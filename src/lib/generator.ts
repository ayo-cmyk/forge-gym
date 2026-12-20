import type { Exercise, Focus, Goal, Muscle, Pattern, Settings, Target, Workout, WorkoutItem } from '../data/types';
import { FOCUS_LABEL, GOAL_LABEL } from '../data/types';
import { uid } from '../db';
import { fmtE1, fmtWeight, increment, roundLoad } from './format';
import { daysSinceMuscle, exerciseSessions, loadFor } from './stats';

interface Scheme { sets: number; repsMin: number; repsMax: number; restSec: number }
interface GoalParams { compound: Scheme; isolation: Scheme; rir: number; finisher: boolean }

export const GOALS: Record<Goal, GoalParams> = {
  strength: { compound: { sets: 5, repsMin: 3, repsMax: 5, restSec: 180 }, isolation: { sets: 3, repsMin: 6, repsMax: 8, restSec: 120 }, rir: 1, finisher: false },
  hypertrophy: { compound: { sets: 4, repsMin: 6, repsMax: 10, restSec: 120 }, isolation: { sets: 3, repsMin: 10, repsMax: 15, restSec: 75 }, rir: 2, finisher: false },
  endurance: { compound: { sets: 3, repsMin: 12, repsMax: 15, restSec: 60 }, isolation: { sets: 3, repsMin: 15, repsMax: 20, restSec: 45 }, rir: 3, finisher: true },
  fatloss: { compound: { sets: 3, repsMin: 10, repsMax: 12, restSec: 45 }, isolation: { sets: 3, repsMin: 12, repsMax: 15, restSec: 30 }, rir: 2, finisher: true }
};

interface Slot { patterns?: Pattern[]; muscles?: Muscle[]; compound?: boolean }
const S = (patterns: Pattern[] | null, muscles: Muscle[] | null, compound?: boolean): Slot => ({
  patterns: patterns ?? undefined, muscles: muscles ?? undefined, compound
});

/** Slots in priority order: the generator fills them until the time budget runs out. */
const TEMPLATES: Record<Exclude<Focus, 'auto'>, Slot[]> = {
  push: [S(['h_push'], ['chest'], true), S(['v_push'], ['shoulders'], true), S(['h_push', 'isolation'], ['chest']), S(['isolation'], ['shoulders']), S(null, ['triceps']), S(['isolation'], ['chest']), S(null, ['triceps'])],
  pull: [S(['v_pull'], ['back'], true), S(['h_pull'], ['back'], true), S(['isolation'], ['shoulders', 'back']), S(null, ['biceps']), S(['h_pull', 'v_pull'], ['back']), S(null, ['biceps']), S(['core'], ['core'])],
  legs: [S(['squat'], ['quads'], true), S(['hinge'], ['hamstrings', 'glutes', 'back'], true), S(['squat', 'lunge'], ['quads', 'glutes']), S(['isolation'], ['quads']), S(['isolation'], ['hamstrings']), S(null, ['calves']), S(['core'], ['core'])],
  upper: [S(['h_push'], ['chest'], true), S(['h_pull', 'v_pull'], ['back'], true), S(['v_push'], ['shoulders'], true), S(['v_pull', 'h_pull'], ['back']), S(null, ['biceps']), S(null, ['triceps']), S(['isolation'], ['shoulders'])],
  lower: [S(['squat'], ['quads'], true), S(['hinge'], ['hamstrings', 'glutes', 'back'], true), S(['lunge'], ['quads', 'glutes']), S(['isolation'], ['hamstrings']), S(null, ['calves']), S(['core'], ['core']), S(['isolation'], ['glutes', 'quads'])],
  full: [S(['squat'], ['quads'], true), S(['h_push'], ['chest'], true), S(['h_pull', 'v_pull'], ['back'], true), S(['hinge'], ['hamstrings', 'glutes', 'back'], true), S(['v_push'], ['shoulders']), S(['core', 'carry'], ['core']), S(null, ['biceps', 'triceps'])]
};

const FOCUS_MUSCLES: Record<Exclude<Focus, 'auto'>, Muscle[]> = {
  push: ['chest', 'shoulders', 'triceps'],
  pull: ['back', 'biceps'],
  legs: ['quads', 'hamstrings', 'glutes', 'calves'],
  upper: ['chest', 'back', 'shoulders', 'biceps', 'triceps'],
  lower: ['quads', 'hamstrings', 'glutes', 'calves'],
  full: ['quads', 'chest', 'back', 'hamstrings', 'shoulders']
};

export interface GenInput { minutes: number; goal: Goal; focus: Focus; seed?: number }
export interface GenResult { name: string; focus: Exclude<Focus, 'auto'>; why: string; items: WorkoutItem[]; minutes: number }

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 10000) / 10000; };
}

function resolveFocus(focus: Focus, minutes: number, history: Workout[], byId: Map<string, Exercise>): { focus: Exclude<Focus, 'auto'>; why: string } {
  if (focus !== 'auto') return { focus, why: `${FOCUS_LABEL[focus]} focus, as chosen.` };
  if (!history.length) return { focus: 'full', why: 'No history yet, so a balanced full-body session.' };
  const since = daysSinceMuscle(history, byId);
  const last = history[history.length - 1];
  const lastFocus = last.focus;
  const options: Exclude<Focus, 'auto'>[] = minutes <= 35 ? ['full', 'upper', 'lower'] : ['push', 'pull', 'legs', 'upper', 'lower', 'full'];
  let best = options[0], bestScore = -Infinity, bestRest = 0;
  for (const f of options) {
    const ms = FOCUS_MUSCLES[f];
    // 72 h is treated as fully recovered; more rest than that earns no extra credit
    const rest = ms.reduce((a, m) => a + Math.min(since(m), 3), 0) / ms.length;
    const score = rest - (f === lastFocus ? 1 : 0) + (f === 'full' ? -0.15 : 0);
    if (score > bestScore) { best = f; bestScore = score; bestRest = rest; }
  }
  const days = bestRest >= 3 ? '3+ days' : `${Math.round(bestRest * 24)} h`;
  return { focus: best, why: `${FOCUS_LABEL[best]} muscles are the most recovered (avg ${days} since trained).` };
}

function matches(ex: Exercise, slot: Slot) {
  if (slot.patterns && !slot.patterns.includes(ex.pattern)) return false;
  if (slot.muscles && !slot.muscles.includes(ex.primary)) return false;
  if (slot.compound !== undefined && ex.compound !== slot.compound) return false;
  return ex.pattern !== 'cardio';
}

function suggestTarget(ex: Exercise, scheme: Scheme, p: GoalParams, history: Workout[], settings: Settings): Target {
  const base: Target = { ...scheme, weight: null };
  if (ex.tracking === 'time') return { ...base, repsMin: 0, repsMax: 0, seconds: ex.pattern === 'carry' ? 40 : 45, reason: 'Hold steady, full tension.' };
  const sessions = exerciseSessions(history, ex.id);
  if (ex.tracking === 'reps') {
    const last = sessions[sessions.length - 1];
    if (last) {
      const goal = Math.max(scheme.repsMin, last.bestReps + 1);
      return { ...base, repsMin: Math.min(goal, last.bestReps + 1), repsMax: Math.max(goal, last.bestReps + 2), reason: `Last time ${last.bestReps} reps best set → aim for ${last.bestReps + 1}+.` };
    }
    return { ...base, reason: 'Find your baseline: stop 2 reps short of failure.' };
  }
  const recent = sessions.slice(-4);
  const last = recent[recent.length - 1];
  if (last?.top?.weight) {
    const w0 = last.top.weight;
    const atTop = last.sets.filter(s => (s.weight ?? 0) >= w0 - 0.01);
    const inRange = (last.top.reps ?? 0) >= scheme.repsMin - 2 && (last.top.reps ?? 0) <= scheme.repsMax + 3;
    if (inRange) {
      if (atTop.every(s => (s.reps ?? 0) >= scheme.repsMax)) {
        const w = roundLoad(w0 + increment(ex.equipment, settings.units), ex.equipment, settings.units);
        return { ...base, weight: w, reason: `Hit ${scheme.repsMax} reps on every set at ${fmtWeight(w0, settings.units)} → add weight.` };
      }
      const r = Math.min(...atTop.map(s => s.reps ?? 0));
      return { ...base, weight: w0, reason: `Same load as last time; beat ${r} reps on your hardest set.` };
    }
  }
  const best = Math.max(0, ...recent.map(s => s.best1rm));
  if (best > 0) {
    const w = roundLoad(loadFor(best, scheme.repsMax, p.rir), ex.equipment, settings.units);
    return { ...base, weight: w, reason: `From your est. 1RM of ${fmtE1(best, settings.units)} for ${scheme.repsMin}–${scheme.repsMax} reps.` };
  }
  return { ...base, reason: `New lift: pick a load you could do for ${scheme.repsMax + p.rir} reps.` };
}

function slotMinutes(t: Target) {
  const workSec = t.seconds ? t.seconds : Math.max(25, ((t.repsMin + t.repsMax) / 2) * 3.5);
  return (t.sets * (workSec + 15) + (t.sets - 1) * t.restSec + 60) / 60;
}

export function generateSession(input: GenInput, history: Workout[], catalogue: Exercise[], byId: Map<string, Exercise>, settings: Settings): GenResult {
  const rand = rng(input.seed ?? Date.now());
  const p = GOALS[input.goal];
  const { focus, why } = resolveFocus(input.focus, input.minutes, history, byId);
  const available = catalogue.filter(e => settings.equipment.includes(e.equipment) && !settings.excluded.includes(e.id));

  const usage = new Map<string, number>();
  for (const w of history) for (const it of w.items) usage.set(it.exerciseId, (usage.get(it.exerciseId) ?? 0) + 1);
  const lastSameFocus = [...history].reverse().find(w => w.focus === focus);
  const recentlyUsed = new Set(lastSameFocus?.items.map(i => i.exerciseId) ?? []);

  let budget = input.minutes - 5; // warm-up
  const finisher = p.finisher && input.minutes >= 30 ? available.filter(e => e.pattern === 'cardio' && e.tracking === 'time') : [];
  const finisherMin = finisher.length ? 8 : 0;
  budget -= finisherMin;

  const chosen: { ex: Exercise; target: Target }[] = [];
  for (const slot of TEMPLATES[focus]) {
    const cands = available.filter(e => matches(e, slot) && !chosen.some(c => c.ex.id === e.id));
    if (!cands.length) continue;
    const scored = cands.map(e => ({
      e,
      // lifts you already do win: progression needs repeat exposure, and their loads are known.
      // Only accessories rotate between sessions of the same focus.
      s: (usage.has(e.id) ? 4 : 0) + Math.min(usage.get(e.id) ?? 0, 6) * 0.3 + (e.compound ? 0.8 : 0)
        - (recentlyUsed.has(e.id) && !slot.compound ? 1 : 0)
        + (e.equipment === 'barbell' && input.goal === 'strength' ? 1 : 0) + (e.custom ? -0.5 : 0) + rand() * 1.5
    })).sort((a, b) => b.s - a.s);
    const ex = scored[0].e;
    const scheme = ex.compound && ex.pattern !== 'isolation' ? p.compound : p.isolation;
    const target = suggestTarget(ex, scheme, p, history, settings);
    const cost = slotMinutes(target);
    if (cost > budget && chosen.length >= 2) break;
    budget -= cost;
    chosen.push({ ex, target });
  }
  // spare time → extra set on the main lifts
  for (const c of chosen) {
    if (!c.ex.compound) continue;
    const extra = slotMinutes({ ...c.target, sets: 1 }) - 1 + c.target.restSec / 60;
    if (extra <= budget && c.target.sets < 6) { c.target.sets += 1; budget -= extra; }
  }
  if (finisherMin) {
    const ex = finisher[Math.floor(rand() * finisher.length)];
    chosen.push({ ex, target: { sets: 6, repsMin: 0, repsMax: 0, seconds: 30, restSec: 30, weight: null, reason: '30 s hard, 30 s easy × 6.' } });
  }
  const used = input.minutes - Math.max(0, budget);
  return {
    name: `${FOCUS_LABEL[focus]} · ${GOAL_LABEL[input.goal]}`,
    focus,
    why,
    minutes: Math.round(used),
    items: chosen.map(({ ex, target }) => ({
      uid: uid(),
      exerciseId: ex.id,
      target,
      sets: Array.from({ length: target.sets }, () => ({ weight: target.weight, reps: null, seconds: null, done: false }))
    }))
  };
}

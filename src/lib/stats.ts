import type { Exercise, Muscle, SetLog, Workout } from '../data/types';

/** Epley estimated one-rep max. Unreliable past ~15 reps, so it is capped there. */
export function e1rm(weight: number, reps: number) {
  if (!weight || !reps) return 0;
  if (reps === 1) return weight;
  return weight * (1 + Math.min(reps, 15) / 30);
}

/** Load for a given rep target, leaving `rir` reps in reserve. */
export function loadFor(oneRm: number, reps: number, rir: number) {
  return oneRm / (1 + (reps + rir) / 30);
}

export const workingSets = (sets: SetLog[]) => sets.filter(s => s.done && !s.warmup);

export function setVolume(s: SetLog) {
  return (s.weight ?? 0) * (s.reps ?? 0);
}

export function workoutVolume(w: Workout) {
  return w.items.reduce((a, it) => a + workingSets(it.sets).reduce((b, s) => b + setVolume(s), 0), 0);
}

export function workoutSetCount(w: Workout) {
  return w.items.reduce((a, it) => a + workingSets(it.sets).length, 0);
}

export interface Session {
  workoutId: string;
  date: number;
  sets: SetLog[];
  top: SetLog | null; // heaviest working set (ties → most reps)
  best1rm: number;
  volume: number;
  bestReps: number;
  bestSeconds: number;
}

export function exerciseSessions(history: Workout[], exerciseId: string): Session[] {
  const out: Session[] = [];
  for (const w of history) {
    const sets = w.items.filter(i => i.exerciseId === exerciseId).flatMap(i => workingSets(i.sets));
    if (!sets.length) continue;
    let top: SetLog | null = null;
    for (const s of sets) {
      if (!top || (s.weight ?? 0) > (top.weight ?? 0) || ((s.weight ?? 0) === (top.weight ?? 0) && (s.reps ?? 0) > (top.reps ?? 0))) top = s;
    }
    out.push({
      workoutId: w.id,
      date: w.startedAt,
      sets,
      top,
      best1rm: Math.max(0, ...sets.map(s => e1rm(s.weight ?? 0, s.reps ?? 0))),
      volume: sets.reduce((a, s) => a + setVolume(s), 0),
      bestReps: Math.max(0, ...sets.map(s => s.reps ?? 0)),
      bestSeconds: Math.max(0, ...sets.map(s => s.seconds ?? 0))
    });
  }
  return out;
}

export interface PR { exerciseId: string; kind: 'e1rm' | 'weight' | 'reps' | 'time'; value: number; date: number; workoutId: string; set: SetLog }

/** Personal records set in `w` compared with all completed workouts before it. */
export function prsInWorkout(w: Workout, history: Workout[], byId: Map<string, Exercise>): PR[] {
  const prior = history.filter(h => h.id !== w.id && h.startedAt < w.startedAt);
  const prs: PR[] = [];
  const ids = [...new Set(w.items.map(i => i.exerciseId))];
  for (const id of ids) {
    const ex = byId.get(id);
    const now = exerciseSessions([w], id)[0];
    if (!now || !ex) continue;
    const before = exerciseSessions(prior, id);
    if (!before.length) continue; // first time isn't a PR, it's a baseline
    if (ex.tracking === 'weight_reps') {
      const best1 = Math.max(...before.map(s => s.best1rm));
      const bestW = Math.max(...before.map(s => s.top?.weight ?? 0));
      const topSet = now.sets.reduce((a, s) => (e1rm(s.weight ?? 0, s.reps ?? 0) > e1rm(a.weight ?? 0, a.reps ?? 0) ? s : a));
      if (now.best1rm > best1 + 0.01) prs.push({ exerciseId: id, kind: 'e1rm', value: now.best1rm, date: w.startedAt, workoutId: w.id, set: topSet });
      else if ((now.top?.weight ?? 0) > bestW + 0.01 && now.top) prs.push({ exerciseId: id, kind: 'weight', value: now.top.weight ?? 0, date: w.startedAt, workoutId: w.id, set: now.top });
    } else if (ex.tracking === 'reps') {
      const best = Math.max(...before.map(s => s.bestReps));
      if (now.bestReps > best) prs.push({ exerciseId: id, kind: 'reps', value: now.bestReps, date: w.startedAt, workoutId: w.id, set: now.sets.find(s => s.reps === now.bestReps)! });
    } else {
      const best = Math.max(...before.map(s => s.bestSeconds));
      if (now.bestSeconds > best) prs.push({ exerciseId: id, kind: 'time', value: now.bestSeconds, date: w.startedAt, workoutId: w.id, set: now.sets.find(s => s.seconds === now.bestSeconds)! });
    }
  }
  return prs;
}

export function allPRs(history: Workout[], byId: Map<string, Exercise>): PR[] {
  return history.flatMap(w => prsInWorkout(w, history, byId)).sort((a, b) => b.date - a.date);
}

/** Start of the ISO-ish week (Monday 00:00) containing ts. */
export function weekStart(ts: number) {
  const d = new Date(ts); d.setHours(0, 0, 0, 0);
  const day = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - day);
  return d.getTime();
}

export function weeklyVolume(history: Workout[], weeks: number) {
  const now = weekStart(Date.now());
  const buckets = Array.from({ length: weeks }, (_, i) => ({ start: now - (weeks - 1 - i) * 7 * 86400000, volume: 0, sessions: 0 }));
  for (const w of history) {
    const ws = weekStart(w.startedAt);
    const b = buckets.find(x => Math.abs(x.start - ws) < 3 * 3600000);
    if (b) { b.volume += workoutVolume(w); b.sessions += 1; }
  }
  return buckets;
}

/** Working sets per primary muscle since `since` (secondary muscles count half). */
export function setsPerMuscle(history: Workout[], byId: Map<string, Exercise>, since: number) {
  const out = new Map<Muscle, number>();
  for (const w of history) {
    if (w.startedAt < since) continue;
    for (const it of w.items) {
      const ex = byId.get(it.exerciseId); if (!ex) continue;
      const n = workingSets(it.sets).length; if (!n) continue;
      out.set(ex.primary, (out.get(ex.primary) ?? 0) + n);
      for (const m of ex.secondary) out.set(m, (out.get(m) ?? 0) + n / 2);
    }
  }
  return out;
}

/** Days since each muscle was last trained as a primary or secondary mover. */
export function daysSinceMuscle(history: Workout[], byId: Map<string, Exercise>) {
  const last = new Map<Muscle, number>();
  for (const w of history) {
    for (const it of w.items) {
      const ex = byId.get(it.exerciseId); if (!ex || !workingSets(it.sets).length) continue;
      for (const m of [ex.primary, ...ex.secondary]) last.set(m, Math.max(last.get(m) ?? 0, w.startedAt));
    }
  }
  const now = Date.now();
  return (m: Muscle) => (last.has(m) ? (now - last.get(m)!) / 86400000 : Infinity);
}

/** Consecutive weeks (ending this week or last) with at least one session. */
export function weekStreak(history: Workout[]) {
  const weeks = new Set(history.map(w => weekStart(w.startedAt)));
  let cur = weekStart(Date.now());
  if (!weeks.has(cur)) cur -= 7 * 86400000;
  let n = 0;
  while (weeks.has(cur)) { n++; cur -= 7 * 86400000; }
  return n;
}

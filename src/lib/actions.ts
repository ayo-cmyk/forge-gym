import { db, uid } from '../db';
import type { Focus, Goal, Workout, WorkoutItem } from '../data/types';

export async function startWorkout(opts: { name?: string; items?: WorkoutItem[]; goal?: Goal; focus?: Focus; plannedMinutes?: number; startedAt?: number; past?: boolean } = {}) {
  const active = (await db.workouts.toArray()).find(w => w.endedAt === null);
  if (active && !opts.past) return active.id;
  const start = opts.startedAt ?? Date.now();
  const w: Workout = {
    id: uid(),
    name: opts.name ?? defaultName(start),
    startedAt: start,
    // a back-dated session is saved as completed straight away and edited in place
    endedAt: opts.past ? start + 60 * 60000 : null,
    goal: opts.goal,
    focus: opts.focus,
    plannedMinutes: opts.plannedMinutes,
    items: opts.items ?? []
  };
  await db.workouts.add(w);
  return w.id;
}

export function defaultName(ts: number) {
  const h = new Date(ts).getHours();
  return h < 11 ? 'Morning session' : h < 16 ? 'Midday session' : 'Evening session';
}

export async function updateWorkout(id: string, fn: (w: Workout) => void) {
  await db.transaction('rw', db.workouts, async () => {
    const w = await db.workouts.get(id);
    if (!w) return;
    fn(w);
    await db.workouts.put(w);
  });
}

/** Ends a workout: keeps only completed sets and drops empty exercises. */
export async function finishWorkout(id: string) {
  await updateWorkout(id, w => {
    w.items = w.items.map(it => ({ ...it, sets: it.sets.filter(s => s.done) })).filter(it => it.sets.length);
    w.endedAt = Date.now();
  });
}

export async function deleteWorkout(id: string) {
  await db.workouts.delete(id);
}

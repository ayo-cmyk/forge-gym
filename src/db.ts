import Dexie, { type EntityTable } from 'dexie';
import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { BUILTIN_EXERCISES } from './data/exercises';
import type { Exercise, Settings, Workout } from './data/types';

class ForgeDB extends Dexie {
  workouts!: EntityTable<Workout, 'id'>;
  customExercises!: EntityTable<Exercise, 'id'>;
  settings!: EntityTable<Settings, 'id'>;
  constructor() {
    super('forge');
    this.version(1).stores({
      workouts: 'id, startedAt, endedAt',
      customExercises: 'id, name',
      settings: 'id'
    });
  }
}

export const db = new ForgeDB();

export const DEFAULT_SETTINGS: Settings = {
  id: 'me',
  name: '',
  units: 'kg',
  bodyweight: null,
  equipment: ['barbell', 'dumbbell', 'kettlebell', 'cable', 'machine', 'bodyweight', 'cardio'],
  excluded: [],
  defaultRest: 90
};

export const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);

export function useSettings(): Settings {
  const s = useLiveQuery(() => db.settings.get('me'), []);
  return s ?? DEFAULT_SETTINGS;
}

export async function saveSettings(patch: Partial<Settings>) {
  const cur = (await db.settings.get('me')) ?? DEFAULT_SETTINGS;
  await db.settings.put({ ...cur, ...patch, id: 'me' });
}

/** Completed workouts, oldest first. */
export function useHistory(): Workout[] {
  const w = useLiveQuery(() => db.workouts.orderBy('startedAt').toArray(), []);
  return useMemo(() => (w ?? []).filter(x => x.endedAt !== null), [w]);
}

export function useActiveWorkout(): Workout | undefined {
  return useLiveQuery(async () => (await db.workouts.toArray()).find(w => w.endedAt === null), []);
}

export function useCatalogue(): { list: Exercise[]; byId: Map<string, Exercise> } {
  const custom = useLiveQuery(() => db.customExercises.toArray(), []);
  return useMemo(() => {
    const list = [...BUILTIN_EXERCISES, ...(custom ?? [])].sort((a, b) => a.name.localeCompare(b.name));
    return { list, byId: new Map(list.map(e => [e.id, e])) };
  }, [custom]);
}

export interface Backup {
  app: 'forge';
  version: 1;
  exportedAt: string;
  settings: Settings | null;
  workouts: Workout[];
  customExercises: Exercise[];
}

export async function exportAll(): Promise<Backup> {
  return {
    app: 'forge',
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: (await db.settings.get('me')) ?? null,
    workouts: await db.workouts.toArray(),
    customExercises: await db.customExercises.toArray()
  };
}

/** Merges a backup into the database. Records with the same id are replaced. */
export async function importAll(data: Backup) {
  if (data?.app !== 'forge' || !Array.isArray(data.workouts)) throw new Error('Not a Forge backup file');
  await db.transaction('rw', db.workouts, db.customExercises, db.settings, async () => {
    if (data.settings) await db.settings.put({ ...DEFAULT_SETTINGS, ...data.settings, id: 'me' });
    await db.customExercises.bulkPut(data.customExercises ?? []);
    await db.workouts.bulkPut(data.workouts);
  });
}

export async function eraseAll() {
  await db.transaction('rw', db.workouts, db.customExercises, db.settings, async () => {
    await db.workouts.clear();
    await db.customExercises.clear();
    await db.settings.clear();
  });
}

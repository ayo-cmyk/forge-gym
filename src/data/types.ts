export type Muscle =
  | 'chest' | 'back' | 'shoulders' | 'quads' | 'hamstrings' | 'glutes'
  | 'biceps' | 'triceps' | 'core' | 'calves' | 'conditioning';

export type Equipment = 'barbell' | 'dumbbell' | 'kettlebell' | 'cable' | 'machine' | 'bodyweight' | 'cardio';

export type Pattern =
  | 'h_push' | 'v_push' | 'h_pull' | 'v_pull' | 'squat' | 'hinge' | 'lunge'
  | 'isolation' | 'core' | 'carry' | 'cardio';

/** weight_reps: load × reps. reps: bodyweight reps (optional added load). time: seconds. */
export type Tracking = 'weight_reps' | 'reps' | 'time';

export interface Exercise {
  id: string;
  name: string;
  primary: Muscle;
  secondary: Muscle[];
  equipment: Equipment;
  pattern: Pattern;
  compound: boolean;
  tracking: Tracking;
  custom?: boolean;
}

export type Goal = 'strength' | 'hypertrophy' | 'endurance' | 'fatloss';
export type Focus = 'auto' | 'push' | 'pull' | 'legs' | 'upper' | 'lower' | 'full';

export interface SetLog {
  weight: number | null; // always kg
  reps: number | null;
  seconds?: number | null;
  done: boolean;
  warmup?: boolean;
  at?: number;
}

export interface Target {
  sets: number;
  repsMin: number;
  repsMax: number;
  weight: number | null; // kg
  seconds?: number;
  restSec: number;
  reason?: string;
}

export interface WorkoutItem {
  uid: string;
  exerciseId: string;
  target?: Target;
  sets: SetLog[];
}

export interface Workout {
  id: string;
  name: string;
  startedAt: number;
  endedAt: number | null;
  goal?: Goal;
  focus?: Focus;
  plannedMinutes?: number;
  items: WorkoutItem[];
  notes?: string;
}

export interface Settings {
  id: 'me';
  name: string;
  units: 'kg' | 'lb';
  bodyweight: number | null; // kg
  equipment: Equipment[];
  excluded: string[];
  defaultRest: number;
}

export const MUSCLE_LABEL: Record<Muscle, string> = {
  chest: 'Chest', back: 'Back', shoulders: 'Shoulders', quads: 'Quads', hamstrings: 'Hamstrings',
  glutes: 'Glutes', biceps: 'Biceps', triceps: 'Triceps', core: 'Core', calves: 'Calves', conditioning: 'Conditioning'
};

export const EQUIPMENT_LABEL: Record<Equipment, string> = {
  barbell: 'Barbell', dumbbell: 'Dumbbell', kettlebell: 'Kettlebell', cable: 'Cable',
  machine: 'Machine', bodyweight: 'Bodyweight', cardio: 'Cardio'
};

export const EQUIPMENT_ICON: Record<Equipment, string> = {
  barbell: 'barbell', dumbbell: 'dumbbell', kettlebell: 'kettlebell', cable: 'cable',
  machine: 'machine', bodyweight: 'rings', cardio: 'stopwatch'
};

export const PATTERN_LABEL: Record<Pattern, string> = {
  h_push: 'Horizontal push', v_push: 'Vertical push', h_pull: 'Horizontal pull', v_pull: 'Vertical pull',
  squat: 'Squat', hinge: 'Hinge', lunge: 'Lunge', isolation: 'Isolation', core: 'Core', carry: 'Carry', cardio: 'Cardio'
};

export const GOAL_LABEL: Record<Goal, string> = {
  strength: 'Strength', hypertrophy: 'Muscle', endurance: 'Endurance', fatloss: 'Fat loss'
};

export const FOCUS_LABEL: Record<Focus, string> = {
  auto: 'Auto', push: 'Push', pull: 'Pull', legs: 'Legs', upper: 'Upper', lower: 'Lower', full: 'Full body'
};

/** Coarse groups used for library filters and weekly split. */
export type Group = 'chest' | 'back' | 'shoulders' | 'legs' | 'arms' | 'core' | 'cardio';
export const GROUP_LABEL: Record<Group, string> = {
  chest: 'Chest', back: 'Back', shoulders: 'Shoulders', legs: 'Legs', arms: 'Arms', core: 'Core', cardio: 'Cardio'
};
export const MUSCLE_GROUP: Record<Muscle, Group> = {
  chest: 'chest', back: 'back', shoulders: 'shoulders', quads: 'legs', hamstrings: 'legs', glutes: 'legs',
  calves: 'legs', biceps: 'arms', triceps: 'arms', core: 'core', conditioning: 'cardio'
};

export const MUSCLE_GROUPS = [
  'Chest',
  'Back',
  'Shoulders',
  'Biceps',
  'Triceps',
  'Forearms',
  'Quads',
  'Hamstrings',
  'Glutes',
  'Calves',
  'Abs',
  'Full Body',
] as const

export type MuscleGroup = (typeof MUSCLE_GROUPS)[number]

export const EQUIPMENT = [
  'Barbell',
  'Dumbbell',
  'Machine',
  'Cable',
  'Bodyweight',
  'Smith Machine',
  'EZ Bar',
  'Kettlebell',
  'Band',
] as const

export type Equipment = (typeof EQUIPMENT)[number]

/** How an exercise's sets are measured: weight × reps (most exercises) or a duration (e.g. Plank). */
export type Tracking = 'reps' | 'time'

/** An entry in the exercise library. */
export interface Exercise {
  id?: number
  name: string
  muscleGroup: MuscleGroup
  equipment: Equipment
  defaultRestSec: number
  /** 'time' = sets are a duration, no weight or reps (e.g. Plank). Missing = weight × reps. */
  tracking?: 'time'
  /** true for exercises the user added themselves (seed exercises are false). */
  isCustom: boolean
}

/**
 * A planned set in a template: target weight and reps, or a target duration for time
 * exercises (see Exercise.tracking). null = no target (left blank).
 */
export interface TemplateSet {
  weightKg: number | null
  reps: number | null
  /** Target duration in seconds, for time exercises. Only stored when set. */
  durationSec?: number
  /** true = a warm-up set (shown as "W", not counted in set numbers or workout stats). Missing = a working set. */
  warmup?: boolean
}

/** One exercise slot inside a workout template. `sets.length` is the number of sets. */
export interface WorkoutExercise {
  exerciseId: number
  sets: TemplateSet[]
  restSec: number
}

/** A reusable workout template, e.g. "Push". */
export interface Workout {
  id?: number
  name: string
  exercises: WorkoutExercise[]
  createdAt: number
  updatedAt: number
  /**
   * Position in the Workouts list (0 = top), set when the user drags templates around.
   * Missing until the first reorder (and on templates created after it): those follow
   * the ordered ones, oldest first. Not indexed, so no schema version was needed.
   */
  order?: number
}

/** A set inside a session. Values are null until typed; completedAt is null until the set is ticked. */
export interface SessionSet {
  /** The template's target for this set, shown as input placeholders. */
  target: TemplateSet
  weightKg: number | null
  reps: number | null
  /** Duration in seconds, for time exercises (instead of weight and reps). Only stored when typed. */
  durationSec?: number
  /** Reps in reserve: how many more reps were left in the tank (optional). */
  rir: number | null
  completedAt: number | null
  /** true = a warm-up set (see TemplateSet.warmup). Copied from the template, changeable during the workout. */
  warmup?: boolean
}

/** One exercise inside a session. A copy of the template row, so editing the template never changes it. */
export interface SessionExercise {
  exerciseId: number
  sets: SessionSet[]
  restSec: number
  /** A note written during this workout (only stored when it has text). */
  note?: string
}

/** The rest countdown running during a workout. */
export interface RestTimer {
  /** The exercise whose set started the rest. */
  exerciseId: number
  /** When the rest ends (epoch ms). The remaining time is always endsAt - now. */
  endsAt: number
  /** Full length in seconds, for the draining progress (grows/shrinks with ±30). */
  durationSec: number
}

/** A performed workout. Timestamps are epoch ms; finishedAt is null while in progress. */
export interface Session {
  id?: number
  workoutId: number | null
  /** Snapshot of the template name so history survives template edits/deletes. */
  workoutName: string
  /**
   * While in progress: the live workout, saved on every change (so it survives the app
   * being closed). After Finish: only what was actually done (completed sets).
   */
  exercises: SessionExercise[]
  /** The rest countdown, while one is running (null/missing = none). */
  rest?: RestTimer | null
  startedAt: number
  finishedAt: number | null
}

/** A single logged set within a session. */
export interface SetLog {
  id?: number
  sessionId: number
  exerciseId: number
  setIndex: number
  /** 0 for a time set (see durationSec). */
  weightKg: number
  /** 0 for a time set (see durationSec). */
  reps: number
  /** Duration in seconds; set only for time exercises (e.g. Plank). */
  durationSec?: number
  rir: number | null
  completedAt: number
  /** true = a warm-up set. Missing on sets logged before warm-ups existed (= working sets). */
  warmup?: boolean
}

/**
 * A calendar day as a local "YYYY-MM-DD" string. The one exception to "timestamps are epoch
 * ms": a measurement or a deadline belongs to a day, not to a moment, and must stay on that
 * day in any time zone. Sorts and compares correctly as plain text. See src/lib/day.ts.
 */
export type Day = string

/** Measurements with one value. Body weight is in kg, body fat in %, the rest in cm. */
export const SINGLE_MEASUREMENTS = ['bodyWeight', 'bodyFat', 'neck', 'shoulders', 'chest', 'waist', 'hips'] as const
/** Measurements taken on both sides of the body, in cm. */
export const PAIRED_MEASUREMENTS = ['arm', 'forearm', 'thigh', 'calf'] as const

export type SingleMeasurement = (typeof SINGLE_MEASUREMENTS)[number]
export type PairedMeasurement = (typeof PAIRED_MEASUREMENTS)[number]

/** One stored value: a single measurement, or one side of a paired one (e.g. "armLeft"). */
export type MeasurementKey = SingleMeasurement | `${PairedMeasurement}${'Left' | 'Right'}`

export const MEASUREMENT_KEYS: readonly MeasurementKey[] = [
  ...SINGLE_MEASUREMENTS,
  ...PAIRED_MEASUREMENTS.flatMap((m) => [`${m}Left`, `${m}Right`] as const),
]

/** Only the values that were entered; a measurement not taken is missing (never null or 0). */
export type MeasurementValues = Partial<Record<MeasurementKey, number>>

/** Everything measured on one day. There is at most one entry per day. */
export interface MeasurementEntry {
  id?: number
  day: Day
  values: MeasurementValues
  createdAt: number
  updatedAt: number
}

interface TargetBase {
  /** Unique within its goal and never changes, so a target can be recognised after edits. */
  id: number
  /** When the target was reached (epoch ms). Once set, it stays ticked. Missing = not reached yet. */
  reachedAt?: number
  /**
   * The day it was added to a goal that had already started: nothing before it counts for this
   * target. Missing = there since the goal's first day. Workouts targets never have it: they
   * count from the goal's first day.
   */
  addedDay?: Day
}

/*
 * `final` in the targets below: the last value, written down once when the goal is closed, so
 * the result stays the same if a measurement or workout is deleted later. Missing = still open.
 */

/** Reach a body weight or another measurement, e.g. waist 92 → 85 cm. */
export interface SingleMeasurementTarget extends TargetBase {
  kind: 'measurement'
  measurement: SingleMeasurement
  start: number
  target: number
  final?: number
}

/** The same for a left/right measurement: each side has its own start, one target counts for both. */
export interface PairedMeasurementTarget extends TargetBase {
  kind: 'measurement'
  measurement: PairedMeasurement
  start: { left: number; right: number }
  target: number
  final?: { left: number; right: number }
}

export interface Lift {
  weightKg: number
  reps: number
}

/** Lift a weight for a number of reps. Only for weight × reps exercises, never time exercises. */
export interface LiftTarget extends TargetBase {
  kind: 'lift'
  exerciseId: number
  /** Snapshot of the name, so the goal stays readable after the exercise is renamed or deleted. */
  exerciseName: string
  /** The best set when the target was made; null = the exercise had never been done. */
  start: Lift | null
  target: Lift
  /** The best set; null = never done. */
  final?: Lift | null
}

/** Finish a number of workouts between the goal's start and end day. */
export interface WorkoutsTarget extends TargetBase {
  kind: 'workouts'
  target: number
  /** Workouts done in the goal's period. */
  final?: number
}

export type GoalTarget = SingleMeasurementTarget | PairedMeasurementTarget | LiftTarget | WorkoutsTarget

/** A period with a deadline and the targets to reach in it. Progress is computed; only the result of a closed goal is stored. */
export interface Goal {
  id?: number
  name: string
  startDay: Day
  /** The deadline: the last day that still counts. */
  endDay: Day
  targets: GoalTarget[]
  /** When the goal was closed (epoch ms). Missing = open. */
  closedAt?: number
  createdAt: number
  updatedAt: number
}

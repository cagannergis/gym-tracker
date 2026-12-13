import type { GoalTargetDraft } from '../db/goals'
import type { LatestValue } from '../db/measurements'
import type { GoalTarget, Lift, MeasurementKey, MeasurementValues } from '../db/types'
import { formatSetResult } from './format'
import { bestLift, meetsLift } from './goalProgress'
import { isPaired, keysOf, MEASUREMENT_INFO, type Measurement } from './measurementInfo'

/*
 * Targets as they're edited in the goal form: numbers may still be missing. No UI here, only
 * the rules: what a target starts from, and what is wrong with it.
 */

export type LatestValues = Partial<Record<MeasurementKey, LatestValue>>

interface DraftBase {
  /** React key. */
  key: number
  /** The target as it was saved; missing = added just now. Keeps its id, start and tick. */
  saved?: GoalTarget
}

export interface MeasurementDraft extends DraftBase {
  kind: 'measurement'
  measurement: Measurement
  /** Start values (one, or left and right); null = not known yet. */
  start: (number | null)[]
  /** Which start values the form asks for, because they were never measured. */
  askStart: boolean[]
  target: number | null
  /** A target from the previous period that was reached after its deadline: there's nothing left to do for it. */
  alreadyMet?: number
}

export interface LiftDraft extends DraftBase {
  kind: 'lift'
  exerciseId: number
  exerciseName: string
  /** Every set done so far (no warm-ups), to find the best one. Empty for a saved target, which has its start. */
  history: Lift[]
  weightKg: number | null
  reps: number | null
}

export interface WorkoutsDraft extends DraftBase {
  kind: 'workouts'
  target: number | null
}

export type TargetDraft = MeasurementDraft | LiftDraft | WorkoutsDraft

// Keys only need to be unique while the app is open, so a simple counter is enough.
let nextKey = 0

export function newMeasurement(measurement: Measurement, latest: LatestValues): MeasurementDraft {
  const start = keysOf(measurement).map((key) => latest[key]?.value ?? null)
  return { key: nextKey++, kind: 'measurement', measurement, start, askStart: start.map((v) => v === null), target: null }
}

export function newLift(exerciseId: number, exerciseName: string, history: Lift[]): LiftDraft {
  return { key: nextKey++, kind: 'lift', exerciseId, exerciseName, history, weightKg: null, reps: null }
}

export const newWorkouts = (): WorkoutsDraft => ({ key: nextKey++, kind: 'workouts', target: null })

/** A saved target, ready to edit. Passing its old `key` keeps the same card on screen after a save. */
export function editTarget(saved: GoalTarget, key = nextKey++): TargetDraft {
  switch (saved.kind) {
    case 'measurement': {
      const start = typeof saved.start === 'number' ? [saved.start] : [saved.start.left, saved.start.right]
      const { measurement, target } = saved
      return { key, saved, kind: 'measurement', measurement, start, askStart: start.map(() => false), target }
    }
    case 'lift': {
      const { exerciseId, exerciseName, target } = saved
      return { key, saved, kind: 'lift', exerciseId, exerciseName, history: [], ...target }
    }
    case 'workouts':
      return { key, saved, kind: 'workouts', target: saved.target }
  }
}

/**
 * An unfinished target of an ended goal, carried into a new one: the same value to reach,
 * starting from where things are now. `history` is for lifts (see LiftDraft).
 */
export function carryOver(old: GoalTarget, latest: LatestValues, history: Lift[]): TargetDraft {
  switch (old.kind) {
    case 'measurement': {
      const draft = newMeasurement(old.measurement, latest)
      const up = (typeof old.start === 'number' ? [old.start] : Object.values(old.start)).some((s) => s < old.target)
      const met = draft.start.every((v) => v !== null && (up ? v >= old.target : v <= old.target))
      return { ...draft, target: old.target, ...(met && { alreadyMet: old.target }) }
    }
    case 'lift':
      return { ...newLift(old.exerciseId, old.exerciseName, history), ...old.target }
    case 'workouts':
      return { ...newWorkouts(), target: old.target }
  }
}

/** The best set a lift target starts from; null = never done. */
export function liftStart(draft: LiftDraft): Lift | null {
  if (draft.saved?.kind === 'lift') return draft.saved.start
  return bestLift(draft.history, liftTarget(draft) ?? undefined)
}

const liftTarget = ({ weightKg, reps }: LiftDraft): Lift | null =>
  weightKg !== null && reps !== null ? { weightKg, reps } : null

/** Why a target can't be saved, in words for the user (`incomplete` = something is still empty); null = it's fine. */
export function targetProblem(draft: TargetDraft): { text: string; incomplete: boolean } | null {
  const wrong = (text: string) => ({ text, incomplete: false })
  const missing = (text: string) => ({ text, incomplete: true })
  switch (draft.kind) {
    case 'measurement': {
      const { min, max, unit } = MEASUREMENT_INFO[draft.measurement]
      const entered = [...draft.start, draft.target].filter((v) => v !== null)
      // "missing": a low value may be half typed ("8" of "82"), so it's only pointed out on Save.
      if (entered.some((v) => v < min || v > max)) return missing(`Enter ${min}–${max} ${unit}`)
      if (draft.start.includes(null)) return missing('Enter your current value')
      const goal = draft.target
      if (goal === null) return missing('Enter a target')
      const start = draft.start as number[]
      if (goal === draft.alreadyMet || start.every((s) => s === goal)) return wrong("You're already there")
      if (start.some((s) => s < goal) && start.some((s) => s > goal)) {
        return wrong('Pick a target above or below both sides')
      }
      return null
    }
    case 'lift': {
      const goal = liftTarget(draft)
      if (goal === null) return missing('Enter kg and reps')
      if (goal.reps < 1) return wrong('Enter at least 1 rep')
      const start = liftStart(draft)
      // Also "missing": on the way to "12" reps, the "1" may look like something already done.
      if (start && meetsLift(start, goal)) return missing(`You've already done ${formatSetResult(start)}`)
      return null
    }
    case 'workouts':
      if (draft.target === null) return missing('Enter a number of workouts')
      return draft.target < 1 ? wrong('Enter at least 1 workout') : null
  }
}

/** Whether the value to reach differs from the saved one (always true for a new target). */
export function isChanged(draft: TargetDraft): boolean {
  const { saved } = draft
  if (!saved) return true
  if (draft.kind === 'lift') {
    return saved.kind !== 'lift' || saved.target.weightKg !== draft.weightKg || saved.target.reps !== draft.reps
  }
  return saved.target !== draft.target
}

/**
 * The target to store. Call only without a problem (see targetProblem). A saved one keeps its id
 * and start. It also keeps its tick, unless its value was changed: that's a new target to
 * reach (user decision).
 */
export function toTarget(draft: TargetDraft): GoalTargetDraft {
  const { saved } = draft
  if (saved && !isChanged(draft)) return saved
  const kept = saved ? { id: saved.id, ...(saved.addedDay && { addedDay: saved.addedDay }) } : {}
  switch (draft.kind) {
    case 'measurement': {
      const { measurement } = draft
      const [first, second] = draft.start as number[]
      const target = draft.target!
      return isPaired(measurement)
        ? { ...kept, kind: 'measurement', measurement, start: { left: first, right: second }, target }
        : { ...kept, kind: 'measurement', measurement, start: first, target }
    }
    case 'lift': {
      const { exerciseId, exerciseName } = draft
      return { ...kept, kind: 'lift', exerciseId, exerciseName, start: liftStart(draft), target: liftTarget(draft)! }
    }
    case 'workouts':
      return { ...kept, kind: 'workouts', target: draft.target! }
  }
}

/** Start values typed in the form: they're also saved as today's measurements. */
export function typedMeasurements(drafts: TargetDraft[]): MeasurementValues {
  const values: MeasurementValues = {}
  for (const draft of drafts) {
    if (draft.kind !== 'measurement') continue
    keysOf(draft.measurement).forEach((key, side) => {
      if (draft.askStart[side]) values[key] = draft.start[side]!
    })
  }
  return values
}

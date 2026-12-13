import type { Day, Goal, GoalTarget, Lift, LiftTarget, MeasurementEntry, Session } from '../db/types'
import { addDays, dayOf, daysBetween, startOfDay } from './day'
import { workingSets } from './sessionStats'

/*
 * How far along a goal is. Only calculations: no database, no UI. Progress is worked out from
 * the measurements and finished workouts inside the goal's period. Only the result of a closed
 * goal is stored (see closedTargets).
 */

export interface GoalData {
  measurements: MeasurementEntry[]
  /** Finished workouts. */
  sessions: Session[]
}

/** Left and right of a paired measurement. */
export type Sides = { left: number; right: number }

/** What the card shows as "now", by kind of target. */
export type TargetNow =
  | { kind: 'measurement'; value: number | Sides }
  /** null = no set yet: the first workout with this exercise sets the starting point. */
  | { kind: 'lift'; best: Lift | null }
  /** `perWeek`: workouts needed per week from now on; null when there's no full week left. */
  | { kind: 'workouts'; done: number; perWeek: number | null }

export interface TargetProgress {
  now: TargetNow
  /** Filled part of the bar, from the start value (0) to the target (1). */
  fraction: number
  /** Where the bar would be today at an even pace (the white marker); null = no marker. */
  expected: number | null
  behind: boolean
  /** When it was reached (epoch ms); missing = not yet. */
  reachedAt?: number
}

export interface GoalProgress {
  /** Days until the deadline: 0 on the last day, negative after it. */
  daysLeft: number
  timeUp: boolean
  reachedCount: number
  allReached: boolean
  /** In the order of `goal.targets`. */
  targets: TargetProgress[]
}

/** "Behind" only shows up once the bar is behind where it should have been this many days ago. */
const GRACE_DAYS = 7
/** A bar is only full when the target was really reached, even if the estimate says otherwise. */
const ALMOST = 0.95
/** Floating-point slack: 0.1 + 0.2 isn't exactly 0.3. */
const EPSILON = 1e-9

export function goalProgress(goal: Goal, data: GoalData, today: Day = dayOf()): GoalProgress {
  const inPeriod = (day: Day) => day >= goal.startDay && day <= goal.endDay
  const period: Period = {
    goal,
    today,
    entries: data.measurements.filter((m) => inPeriod(m.day)).sort((a, b) => (a.day < b.day ? -1 : 1)),
    sessions: data.sessions
      .filter((s) => s.finishedAt !== null && inPeriod(dayOf(s.startedAt)))
      .sort((a, b) => a.startedAt - b.startedAt),
  }
  const targets = goal.targets.map((t) => targetProgress(t, period))
  const daysLeft = daysBetween(today, goal.endDay)
  const reachedCount = targets.filter((t) => t.reachedAt !== undefined).length
  return {
    daysLeft,
    timeUp: daysLeft < 0,
    reachedCount,
    allReached: targets.length > 0 && reachedCount === targets.length,
    targets,
  }
}

/** The targets of a goal that's being closed, with their result written into them. */
export function closedTargets(goal: Goal, data: GoalData): GoalTarget[] {
  const { targets } = goalProgress(goal, data)
  return goal.targets.map((target, i) => {
    const { now, reachedAt } = targets[i]
    const final = now.kind === 'measurement' ? now.value : now.kind === 'lift' ? now.best : now.done
    return { ...target, final, ...(reachedAt !== undefined && { reachedAt }) } as GoalTarget
  })
}

/** Days from the goal's first day to the day the last target was reached (at least 1). */
export function daysTaken(goal: Goal, progress: GoalProgress): number {
  const last = Math.max(...progress.targets.map((t) => t.reachedAt ?? 0))
  return Math.max(1, daysBetween(goal.startDay, dayOf(last)))
}

interface Period {
  goal: Goal
  today: Day
  /** Inside the period only, oldest first. */
  entries: MeasurementEntry[]
  sessions: Session[]
}

function targetProgress(target: GoalTarget, period: Period): TargetProgress {
  const progress = calculate(target, since(target.addedDay, period))
  // Once written down, a tick stays, whatever the later values are.
  const reachedAt = target.reachedAt ?? progress.reachedAt
  if (reachedAt !== undefined) return { now: progress.now, fraction: 1, expected: null, behind: false, reachedAt }
  return period.today > period.goal.endDay ? { ...progress, expected: null, behind: false } : progress
}

/** For a target added later, only what was recorded from that day on. */
function since(day: Day | undefined, period: Period): Period {
  if (day === undefined) return period
  return {
    ...period,
    entries: period.entries.filter((m) => m.day >= day),
    sessions: period.sessions.filter((s) => dayOf(s.startedAt) >= day),
  }
}

function calculate(target: GoalTarget, period: Period): TargetProgress {
  switch (target.kind) {
    case 'measurement':
      return measurementProgress(target, period)
    case 'lift':
      return liftProgress(target, period)
    case 'workouts':
      return workoutsProgress(target.target, period)
  }
}

/** Share of the time between `from` and the deadline that has passed on `day` (0 to 1). */
function elapsed(period: Period, day: Day, from: Day = period.goal.startDay): number {
  return clamp(daysBetween(from, day) / Math.max(1, daysBetween(from, period.goal.endDay)))
}

/** The marker, and whether the bar is behind it by more than the grace period. */
function pace(period: Period, fraction: number, from?: Day) {
  const weekAgo = elapsed(period, addDays(period.today, -GRACE_DAYS), from)
  return { expected: elapsed(period, period.today, from), behind: fraction < weekAgo - EPSILON }
}

// ---- Measurements ----------------------------------------------------------------------

type MeasurementTarget = Extract<GoalTarget, { kind: 'measurement' }>

function measurementProgress(target: MeasurementTarget, period: Period): TargetProgress {
  const { start: startValue, target: goal } = target
  const paired = typeof startValue !== 'number'
  const start = paired ? [startValue.left, startValue.right] : [startValue]
  const keys = paired
    ? ([`${target.measurement}Left`, `${target.measurement}Right`] as string[])
    : [target.measurement as string]
  // The form only allows a target above both sides or below both, so one side tells the direction.
  const up = start.some((s) => s < goal)
  const isMet = (value: number) => (up ? value >= goal : value <= goal)

  // Day by day: a side that wasn't measured that day keeps its last value.
  let now = start
  let reachedAt: number | undefined
  for (const entry of period.entries) {
    const values = entry.values as Record<string, number | undefined>
    now = now.map((value, side) => values[keys[side]] ?? value)
    if (reachedAt === undefined && now.every(isMet)) reachedAt = startOfDay(entry.day)
  }

  // The side that is further behind decides.
  const fraction = Math.min(
    ...now.map((value, side) => (isMet(value) ? 1 : clamp(ratio(value - start[side], goal - start[side])))),
  )
  return {
    now: { kind: 'measurement', value: paired ? { left: now[0], right: now[1] } : now[0] },
    fraction,
    ...pace(period, fraction, target.addedDay),
    reachedAt,
  }
}

// ---- Lifts -----------------------------------------------------------------------------

/**
 * Weight and reps as one number, so 105 kg × 9 can be placed between 100 × 10 and 110 × 8:
 * the estimated one-rep max (Epley's formula). Without weight on the target (pull-ups,
 * logged as 0 kg) only the reps count.
 */
const strength = (lift: Lift, target?: Lift) =>
  target?.weightKg === 0 ? lift.reps : lift.weightKg * (1 + lift.reps / 30)

/** The strongest set. Failed attempts (0 reps) don't count. */
export function bestLift(lifts: Lift[], target?: Lift): Lift | null {
  return lifts
    .filter((l) => l.reps > 0)
    .reduce<Lift | null>((best, l) => (best && strength(best, target) >= strength(l, target) ? best : l), null)
}

/** The target itself was lifted: at least its weight, for at least its reps. An estimate isn't enough. */
export const meetsLift = (lift: Lift, target: Lift) => lift.weightKg >= target.weightKg && lift.reps >= target.reps

function liftProgress(target: LiftTarget, period: Period): TargetProgress {
  const goal = target.target
  const workouts = period.sessions
    .map((session) => ({ session, sets: liftsOf(session, target.exerciseId) }))
    .filter(({ sets }) => sets.length > 0)

  const reachedAt = workouts.find(({ sets }) => sets.some((s) => meetsLift(s, goal)))?.session.finishedAt ?? undefined

  // Never done when the goal was made: the first workout is the starting point, and the
  // even pace runs from that day.
  const start = target.start ?? bestLift(workouts[0]?.sets ?? [], goal)
  if (!start) return { now: { kind: 'lift', best: null }, fraction: 0, expected: null, behind: false }
  const from = target.start ? target.addedDay : dayOf(workouts[0].session.startedAt)

  const best = bestLift([start, ...workouts.flatMap((w) => w.sets)], goal) ?? start
  const now = { kind: 'lift', best } as const
  const range = strength(goal, goal) - strength(start, goal)
  // By the estimate the start is already as strong as the target (100 × 12 → 110 × 8): there
  // is no distance left to show a pace on.
  if (range <= 0) return { now, fraction: ALMOST, expected: null, behind: false, reachedAt }

  const fraction = Math.min(ALMOST, clamp((strength(best, goal) - strength(start, goal)) / range))
  return { now, fraction, ...pace(period, fraction, from), reachedAt }
}

/** A workout's working sets of one exercise as lifts (no warm-ups, time sets or 0-rep attempts). */
function liftsOf(session: Session, exerciseId: number): Lift[] {
  return workingSets(session.exercises.filter((e) => e.exerciseId === exerciseId).flatMap((e) => e.sets)).flatMap((s) =>
    s.weightKg !== null && s.reps && s.durationSec === undefined ? [{ weightKg: s.weightKg, reps: s.reps }] : [],
  )
}

// ---- Workouts --------------------------------------------------------------------------

function workoutsProgress(target: number, period: Period): TargetProgress {
  const { goal, today, sessions } = period
  const done = sessions.length
  const expected = elapsed(period, today)
  // The last day still counts.
  const weeksLeft = (daysBetween(today, goal.endDay) + 1) / 7
  return {
    now: { kind: 'workouts', done, perWeek: weeksLeft >= 1 ? Math.max(0, target - done) / weeksLeft : null },
    fraction: clamp(done / target),
    expected,
    // Whole workouts: if 5.4 are due by today, 5 is on pace.
    behind: done < Math.floor(target * expected + EPSILON),
    reachedAt: sessions[target - 1]?.finishedAt ?? undefined,
  }
}

/** Workouts per week to reach `target` within the period (both days included). */
export const workoutsPerWeek = (target: number, startDay: Day, endDay: Day) =>
  target / ((daysBetween(startDay, endDay) + 1) / 7)

const ratio = (a: number, b: number) => (b === 0 ? 0 : a / b)
const clamp = (n: number) => Math.min(1, Math.max(0, n))

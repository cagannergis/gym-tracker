import type { Goal, GoalTarget } from '../db/types'
import { dayOf } from './day'
import { formatNumber, formatPeriod, formatSetResult } from './format'
import type { TargetNow } from './goalProgress'
import { MEASUREMENT_INFO } from './measurementInfo'

/* A goal's targets in words, the same on the cards, in the celebration and on the result page. */

export function labelOf(target: GoalTarget): string {
  if (target.kind === 'measurement') return MEASUREMENT_INFO[target.measurement].label
  return target.kind === 'lift' ? target.exerciseName : 'Workouts'
}

/** The unit of a measurement; empty for the other kinds, whose values speak for themselves. */
export const unitOf = (target: GoalTarget): string =>
  target.kind === 'measurement' ? MEASUREMENT_INFO[target.measurement].unit : ''

export function nowText(now: TargetNow): string {
  if (now.kind === 'workouts') return String(now.done)
  if (now.kind === 'lift') return now.best ? formatSetResult(now.best) : '–'
  return typeof now.value === 'number'
    ? formatNumber(now.value)
    : `L ${formatNumber(now.value.left)} · R ${formatNumber(now.value.right)}`
}

export function targetText(target: GoalTarget): string {
  if (target.kind === 'lift') return formatSetResult(target.target)
  if (target.kind === 'workouts') return String(target.target)
  return `${formatNumber(target.target)} ${unitOf(target)}`
}

/** Where a target started; null for a number of workouts and a lift that had never been done. */
export function startText(target: GoalTarget): string | null {
  if (target.kind === 'measurement') return nowText({ kind: 'measurement', value: target.start })
  return target.kind === 'lift' && target.start ? formatSetResult(target.start) : null
}

/** A closed goal's last value; a dash if there's none. */
export function finalText(target: GoalTarget): string {
  if (target.final === undefined) return '–'
  if (target.kind === 'measurement') return nowText({ kind: 'measurement', value: target.final })
  if (target.kind === 'lift') return nowText({ kind: 'lift', best: target.final })
  return String(target.final)
}

/** "3 of 4 reached" for a closed goal. */
export const resultText = (goal: Goal): string =>
  `${goal.targets.filter((t) => t.reachedAt !== undefined).length} of ${goal.targets.length} reached`

/** A closed goal's dates. One that was completed early ends on the day it was closed (user decision). */
export function datesText(goal: Goal): string {
  const closed = dayOf(goal.closedAt)
  return formatPeriod(goal.startDay, closed < goal.endDay ? closed : goal.endDay)
}

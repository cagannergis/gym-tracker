import { CircleCheckFill } from '@gravity-ui/icons'
import { motion } from 'motion/react'
import type { Goal, GoalTarget } from '../db/types'
import { formatDay, formatNumber, formatSetResult } from '../lib/format'
import type { GoalProgress, TargetNow, TargetProgress } from '../lib/goalProgress'
import { MEASUREMENT_INFO } from '../lib/measurementInfo'
import { fadeUp, spring } from '../lib/motion'

/** The days left are orange from here on. */
const DEADLINE_SOON_DAYS = 14

/** One goal on the Goals page: time left, how many targets are reached, and a bar per target. */
export function GoalCard({ goal, progress, onOpen }: { goal: Goal; progress: GoalProgress; onOpen: () => void }) {
  const { daysLeft, timeUp, reachedCount, targets } = progress
  const timeColor = timeUp ? 'text-muted' : daysLeft <= DEADLINE_SOON_DAYS ? 'text-deadline' : ''

  return (
    <motion.li variants={fadeUp}>
      <button
        type="button"
        onClick={onOpen}
        className="w-full rounded-3xl bg-surface p-4 text-left transition-transform duration-150 active:scale-[0.98]"
      >
        <div className="flex items-baseline gap-3">
          <h2 className="min-w-0 flex-1 truncate text-lg font-semibold">{goal.name}</h2>
          <span className={`shrink-0 text-sm font-semibold tabular-nums ${timeColor}`}>{timeLeft(daysLeft)}</span>
        </div>
        <div className="mt-0.5 flex justify-between gap-3 text-sm text-muted tabular-nums">
          <span>
            {reachedCount} of {targets.length} reached
          </span>
          <span>{formatDay(goal.endDay)}</span>
        </div>

        <ul className="mt-4 flex flex-col gap-4">
          {goal.targets.map((target, i) => (
            <TargetRow key={target.id} target={target} progress={targets[i]} />
          ))}
        </ul>
      </button>
    </motion.li>
  )
}

function timeLeft(days: number): string {
  if (days < 0) return "Time's up"
  if (days === 0) return 'Last day'
  return days === 1 ? '1 day left' : `${days} days left`
}

function TargetRow({ target, progress }: { target: GoalTarget; progress: TargetProgress }) {
  const { now, behind } = progress
  const reached = progress.reachedAt !== undefined
  /** A lift that was never done: the first workout decides where its bar starts. */
  const waiting = now.kind === 'lift' && now.best === null && !reached
  const perWeek = now.kind === 'workouts' && !reached ? now.perWeek : null

  return (
    <li>
      <div className="flex items-baseline gap-2">
        <span className="min-w-0 flex-1 truncate font-medium">{labelOf(target)}</span>
        <span className="shrink-0 tabular-nums">
          {!waiting && <span className="font-semibold">{nowText(now)}</span>}
          <span className="text-sm text-muted">
            {!waiting && ' / '}
            {targetText(target)}
          </span>
        </span>
        {reached && (
          <span className="self-center text-accent">
            <CircleCheckFill aria-hidden className="size-5" />
            <span className="sr-only">Reached</span>
          </span>
        )}
      </div>

      {waiting ? (
        // Instead of a bar, which would look empty for no clear reason (user decision).
        <p className="mt-1 text-sm text-muted">Your first workout sets the starting point.</p>
      ) : (
        <ProgressBar fraction={progress.fraction} expected={progress.expected} />
      )}

      {(behind || perWeek !== null) && (
        <div className="mt-2 flex justify-between text-sm tabular-nums">
          <span className="font-semibold">{behind && 'Behind'}</span>
          {perWeek !== null && <span className="text-muted">{formatNumber(perWeek)} per week needed</span>}
        </div>
      )}
    </li>
  )
}

/** Green from the start value to now; the white marker is where an even pace would be today. */
function ProgressBar({ fraction, expected }: { fraction: number; expected: number | null }) {
  return (
    <div aria-hidden className="relative mt-2.5 h-2.5">
      {/* The ring keeps the empty part visible: the dark track alone hardly differs from the card. */}
      <div className="absolute inset-0 overflow-hidden rounded-full bg-default ring-1 ring-field-border ring-inset">
        <motion.div
          initial={{ x: '-100%' }}
          animate={{ x: `${(fraction - 1) * 100}%` }}
          transition={{ ...spring.smooth, delay: 0.15 }}
          className="h-full rounded-full bg-accent"
        />
      </div>
      {expected !== null && (
        // The dark edge separates it from the green, next to which white is only 2.3:1. Kept
        // just inside the bar's ends on the first and last day.
        <span
          style={{ left: `clamp(2px, ${expected * 100}%, calc(100% - 2px))` }}
          className="absolute -inset-y-1 w-1 -translate-x-1/2 rounded-full bg-foreground ring-2 ring-surface"
        />
      )}
    </div>
  )
}

function labelOf(target: GoalTarget): string {
  if (target.kind === 'measurement') return MEASUREMENT_INFO[target.measurement].label
  return target.kind === 'lift' ? target.exerciseName : 'Workouts'
}

function nowText(now: TargetNow): string {
  if (now.kind === 'workouts') return String(now.done)
  if (now.kind === 'lift') return now.best ? formatSetResult(now.best) : '–'
  return typeof now.value === 'number'
    ? formatNumber(now.value)
    : `L ${formatNumber(now.value.left)} · R ${formatNumber(now.value.right)}`
}

function targetText(target: GoalTarget): string {
  if (target.kind === 'lift') return formatSetResult(target.target)
  if (target.kind === 'workouts') return String(target.target)
  return `${formatNumber(target.target)} ${MEASUREMENT_INFO[target.measurement].unit}`
}

import { CircleCheckFill } from '@gravity-ui/icons'
import { Button } from '@heroui/react'
import { motion } from 'motion/react'
import type { Goal, GoalTarget } from '../db/types'
import { formatDay, formatNumber } from '../lib/format'
import { groupTargets, titleWithReached } from '../lib/goalGroups'
import type { GoalProgress, TargetProgress } from '../lib/goalProgress'
import { labelOf, nowText, targetText } from '../lib/goalText'
import { fadeUp, spring } from '../lib/motion'
import { ConfirmDeleteButton } from './ConfirmDeleteButton'
import { TargetGroupTitle } from './TargetGroupTitle'

/** The days left are orange from here on. */
const DEADLINE_SOON_DAYS = 14

interface GoalCardProps {
  goal: Goal
  progress: GoalProgress
  onOpen: () => void
  /** Offered once the deadline has passed. */
  onNewPeriod: () => void
  onClose: () => void
}

/**
 * One goal on the Goals page: time left, how many targets are reached, and a bar per target,
 * grouped by kind.
 * After the deadline it also asks what to do with the goal.
 */
export function GoalCard({ goal, progress, onOpen, onNewPeriod, onClose }: GoalCardProps) {
  const { daysLeft, timeUp, reachedCount, allReached, targets } = progress
  const timeColor = timeUp ? 'text-muted' : daysLeft <= DEADLINE_SOON_DAYS ? 'text-deadline' : ''
  const groups = groupTargets(goal.targets.map((target, i) => ({ kind: target.kind, target, progress: targets[i] })))

  return (
    <motion.li
      variants={fadeUp}
      className="rounded-3xl bg-surface transition-[scale] duration-150 has-[>button:active]:scale-[0.98]"
    >
      <button type="button" onClick={onOpen} className="w-full rounded-3xl p-4 text-left">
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

        <div className="mt-4 flex flex-col gap-6">
          {groups.map((group) => (
            <div key={group.kind} className="flex flex-col gap-3">
              {group.title && (
                <TargetGroupTitle>
                  {titleWithReached(
                    group,
                    group.items.filter((t) => t.progress.reachedAt !== undefined).length,
                    group.items.length,
                  )}
                </TargetGroupTitle>
              )}
              <ul className="flex flex-col gap-4">
                {group.items.map(({ target, progress }) => (
                  <TargetRow key={target.id} target={target} progress={progress} />
                ))}
              </ul>
            </div>
          ))}
        </div>
      </button>

      {/* With every target reached, the celebration closes the goal instead. */}
      {timeUp && !allReached && (
        <div className="flex flex-col gap-2 px-4 pt-1 pb-4">
          <Button fullWidth onPress={onNewPeriod}>
            Start new period
          </Button>
          {/* Two taps: a closed goal can't be opened again. */}
          <ConfirmDeleteButton label="Close" variant="secondary" onConfirm={onClose} className="w-full" />
        </div>
      )}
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

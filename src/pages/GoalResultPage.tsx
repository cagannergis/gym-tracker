import { CircleCheckFill } from '@gravity-ui/icons'
import { motion } from 'motion/react'
import { ConfirmDeleteButton } from '../components/ConfirmDeleteButton'
import { Page } from '../components/Page'
import { TargetGroupTitle } from '../components/TargetGroupTitle'
import { deleteGoal } from '../db/goals'
import type { Goal, GoalTarget } from '../db/types'
import { dayOf } from '../lib/day'
import { formatDay } from '../lib/format'
import { groupTargets, titleWithReached } from '../lib/goalGroups'
import { datesText, finalText, labelOf, resultText, startText, targetText, unitOf } from '../lib/goalText'
import { fadeUp } from '../lib/motion'
import { useGoBack } from '../lib/useGoBack'

/**
 * /goals/:goalId of a closed goal (see GoalEditorPage): its result, read-only. Everything here
 * was written down when the goal was closed, so later changes to the data don't show.
 */
export function GoalResultPage({ goal }: { goal: Goal }) {
  const goBack = useGoBack('/goals')

  return (
    <Page title={goal.name} back={{ label: 'Goals', onPress: goBack }}>
      <motion.p variants={fadeUp} className="flex flex-wrap justify-between gap-x-3 text-muted tabular-nums">
        <span>{datesText(goal)}</span>
        <span>{resultText(goal)}</span>
      </motion.p>

      {groupTargets(goal.targets).map((group) => (
        <section key={group.kind} className="flex flex-col gap-3">
          {group.title && (
            <motion.div variants={fadeUp}>
              <TargetGroupTitle>
                {titleWithReached(
                  group,
                  group.items.filter((t) => t.reachedAt !== undefined).length,
                  group.items.length,
                )}
              </TargetGroupTitle>
            </motion.div>
          )}
          <ul className="flex flex-col gap-2">
            {group.items.map((target) => (
              <motion.li key={target.id} variants={fadeUp} className="rounded-3xl bg-surface p-4">
                <TargetResult target={target} />
              </motion.li>
            ))}
          </ul>
        </section>
      ))}

      <motion.div variants={fadeUp} className="flex justify-center pt-4">
        <ConfirmDeleteButton label="Delete" onConfirm={() => void deleteGoal(goal.id!).then(goBack)} />
      </motion.div>
    </Page>
  )
}

function TargetResult({ target }: { target: GoalTarget }) {
  const { reachedAt } = target
  const start = startText(target)
  const unit = unitOf(target)

  return (
    <>
      <div className="flex items-center gap-2">
        <h3 className="min-w-0 flex-1 truncate font-medium">{labelOf(target)}</h3>
        {reachedAt === undefined ? (
          <span className="shrink-0 text-sm text-muted">Not reached</span>
        ) : (
          <span className="flex shrink-0 items-center gap-1.5 text-sm text-muted">
            {/* The final value may be short of the target again: the day says when it was there. */}
            Reached · {formatDay(dayOf(reachedAt))}
            <CircleCheckFill aria-hidden className="size-5 text-accent" />
          </span>
        )}
      </div>
      <dl className="mt-3 flex flex-col gap-1 tabular-nums">
        {target.kind !== 'workouts' && <Value label="Start" value={start ? `${start} ${unit}` : 'Not done yet'} />}
        <Value label="Final" value={`${finalText(target)} ${unit}`} strong />
        <Value label="Target" value={targetText(target)} />
      </dl>
    </>
  )
}

function Value({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted">{label}</dt>
      <dd className={strong ? 'font-semibold' : ''}>{value}</dd>
    </div>
  )
}

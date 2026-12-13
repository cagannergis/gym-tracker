import { TargetDart } from '@gravity-ui/icons'
import { useLiveQuery } from 'dexie-react-hooks'
import { motion, useIsPresent } from 'motion/react'
import { useEffect } from 'react'
import { useNavigate } from 'react-router'
import { EmptyState } from '../components/EmptyState'
import { GoalCard } from '../components/GoalCard'
import { GoalCelebration } from '../components/GoalCelebration'
import { Page } from '../components/Page'
import { PastGoals } from '../components/PastGoals'
import { db } from '../db/db'
import { closeGoal, loadGoalData, markReached } from '../db/goals'
import type { Day } from '../db/types'
import { goalProgress } from '../lib/goalProgress'
import { stagger } from '../lib/motion'
import { useToday } from '../lib/useToday'
import { newPeriodOf } from '../navigation'

/**
 * Goals tab: one card per open goal, the nearest deadline on top, and the closed ones at the
 * bottom. The round + adds one. A goal with every target reached is celebrated here, and
 * closed once that's dismissed: until then it's celebrated again on every visit.
 */
export function GoalsPage() {
  const navigate = useNavigate()
  const today = useToday()
  const { open: goals, past } = useLiveQuery(() => loadGoals(today), [today]) ?? {}
  // Not while this page is already sliding away.
  const isPresent = useIsPresent()
  const completed = (isPresent && goals?.find(({ progress }) => progress.allReached)) || null

  // Reached targets are written down once, so they stay ticked whatever the later values are.
  useEffect(() => {
    for (const { goal, progress } of goals ?? []) {
      const reached = goal.targets.flatMap((t, i) => {
        const at = progress.targets[i].reachedAt
        return t.reachedAt === undefined && at !== undefined ? [{ targetId: t.id, at }] : []
      })
      if (reached.length > 0) void markReached(goal.id!, reached)
    }
  }, [goals])

  return (
    <Page title="Goals">
      {goals?.length === 0 && (
        <EmptyState
          Icon={TargetDart}
          title={past?.length ? 'No open goals' : 'No goals yet'}
          description="Tap + to set a deadline and the targets you want to reach by then."
        />
      )}
      {goals && goals.length > 0 && (
        // Its own stagger: the list mounts after the data loads, i.e. after the page's stagger already ran.
        <motion.ul variants={stagger(0.06)} initial="hidden" animate="show" className="flex flex-col gap-3">
          {goals.map(({ goal, progress }) => (
            <GoalCard
              key={goal.id}
              goal={goal}
              progress={progress}
              onOpen={() => navigate(`/goals/${goal.id}`)}
              onNewPeriod={() => navigate('/goals/new', { state: newPeriodOf(goal.id!) })}
              onClose={() => void closeGoal(goal.id!)}
            />
          ))}
        </motion.ul>
      )}
      {past && past.length > 0 && <PastGoals goals={past} onOpen={(goal) => navigate(`/goals/${goal.id}`)} />}
      <GoalCelebration completed={completed} onDone={(goal) => void closeGoal(goal.id!)} />
    </Page>
  )
}

/** Open goals with their progress, in the order of the list, and closed ones, the latest first. */
async function loadGoals(today: Day) {
  const all = await db.goals.toArray()
  const goals = all.filter((g) => g.closedAt === undefined)
  const past = all.filter((g) => g.closedAt !== undefined).sort((a, b) => b.closedAt! - a.closedAt!)
  if (goals.length === 0) return { open: [], past }
  // Nothing before the earliest goal can count.
  const data = await loadGoalData(goals.map((g) => g.startDay).sort()[0])
  const open = goals
    .map((goal) => ({ goal, progress: goalProgress(goal, data, today) }))
    .sort(
      (a, b) =>
        Number(a.progress.timeUp) - Number(b.progress.timeUp) || // past their deadline: at the bottom
        a.progress.daysLeft - b.progress.daysLeft ||
        a.goal.createdAt - b.goal.createdAt,
    )
  return { open, past }
}

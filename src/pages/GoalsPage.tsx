import { TargetDart } from '@gravity-ui/icons'
import { useLiveQuery } from 'dexie-react-hooks'
import { motion } from 'motion/react'
import { useEffect } from 'react'
import { useNavigate } from 'react-router'
import { EmptyState } from '../components/EmptyState'
import { GoalCard } from '../components/GoalCard'
import { Page } from '../components/Page'
import { db } from '../db/db'
import { markReached } from '../db/goals'
import { startOfDay } from '../lib/day'
import { goalProgress } from '../lib/goalProgress'
import { stagger } from '../lib/motion'

/** Goals tab: one card per goal, the nearest deadline on top. The round + adds one. */
export function GoalsPage() {
  const navigate = useNavigate()
  const goals = useLiveQuery(loadGoals)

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
          title="No goals yet"
          description="Tap + to set a deadline and the targets you want to reach by then."
        />
      )}
      {goals && goals.length > 0 && (
        // Its own stagger: the list mounts after the data loads, i.e. after the page's stagger already ran.
        <motion.ul variants={stagger(0.06)} initial="hidden" animate="show" className="flex flex-col gap-3">
          {goals.map(({ goal, progress }) => (
            <GoalCard key={goal.id} goal={goal} progress={progress} onOpen={() => navigate(`/goals/${goal.id}`)} />
          ))}
        </motion.ul>
      )}
    </Page>
  )
}

/** Every goal with its progress, in the order of the list. */
async function loadGoals() {
  const goals = await db.goals.toArray()
  if (goals.length === 0) return []
  // Nothing before the earliest goal can count.
  const from = goals.map((g) => g.startDay).sort()[0]
  const [measurements, sessions] = await Promise.all([
    db.measurements.where('day').aboveOrEqual(from).toArray(),
    db.sessions
      .where('startedAt')
      .aboveOrEqual(startOfDay(from))
      .filter((s) => s.finishedAt !== null)
      .toArray(),
  ])
  return goals
    .map((goal) => ({ goal, progress: goalProgress(goal, { measurements, sessions }) }))
    .sort(
      (a, b) =>
        Number(a.progress.timeUp) - Number(b.progress.timeUp) || // past their deadline: at the bottom
        a.progress.daysLeft - b.progress.daysLeft ||
        a.goal.createdAt - b.goal.createdAt,
    )
}

import { CircleCheckFill } from '@gravity-ui/icons'
import { Button } from '@heroui/react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import type { Goal } from '../db/types'
import { groupTargets } from '../lib/goalGroups'
import { daysTaken, type GoalProgress } from '../lib/goalProgress'
import { labelOf, nowText, startText, unitOf } from '../lib/goalText'
import { fadeUp, spring, stagger } from '../lib/motion'
import { CelebrationCheck } from './CelebrationCheck'
import { TargetGroupTitle } from './TargetGroupTitle'

interface CompletedGoal {
  goal: Goal
  progress: GoalProgress
}

interface GoalCelebrationProps {
  completed: CompletedGoal | null
  onDone: (goal: Goal) => void
}

/**
 * Full-screen celebration of a goal whose targets were all reached. Pass null for none.
 * Passing the next goal after Done swaps the content, so several are shown one by one.
 */
export function GoalCelebration({ completed, onDone }: GoalCelebrationProps) {
  return createPortal(
    <AnimatePresence>
      {completed && <Overlay key="celebration" completed={completed} onDone={onDone} />}
    </AnimatePresence>,
    document.body,
  )
}

function Overlay({ completed, onDone }: { completed: CompletedGoal; onDone: (goal: Goal) => void }) {
  const dialog = useRef<HTMLDivElement>(null)

  // It covers everything, so nothing behind it can be reached (also not by a screen reader).
  useEffect(() => {
    const app = document.getElementById('root')!
    app.inert = true
    dialog.current?.focus()
    return () => {
      app.inert = false
    }
  }, [])

  return (
    <motion.div
      ref={dialog}
      role="dialog"
      aria-modal
      aria-labelledby="goal-celebration"
      tabIndex={-1}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-50 bg-background outline-none"
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={completed.goal.id}
          exit={{ opacity: 0, transition: { duration: 0.15 } }}
          className="mx-auto h-full max-w-lg overflow-y-auto overscroll-contain px-4 pt-[max(1.5rem,env(safe-area-inset-top))]"
        >
          <Content {...completed} onDone={onDone} />
        </motion.div>
      </AnimatePresence>
    </motion.div>
  )
}

function Content({ goal, progress, onDone }: CompletedGoal & { onDone: (goal: Goal) => void }) {
  const days = daysTaken(goal, progress)
  // No "2 of 2" in the titles: everything is reached here.
  const groups = groupTargets(
    goal.targets.map((target, i) => ({ kind: target.kind, target, now: progress.targets[i].now })),
  )

  return (
    <motion.div variants={stagger(0.07, 0.35)} initial="hidden" animate="show" className="flex min-h-full flex-col gap-6">
      <header className="flex flex-col items-center gap-4 pt-10 text-center">
        <CelebrationCheck />
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...spring.smooth, delay: 0.3 }}
        >
          <h1 id="goal-celebration" className="text-3xl font-bold tracking-tight">
            Goal reached
          </h1>
          <p className="mt-1 text-muted">
            <span className="font-semibold text-foreground">{goal.name}</span> · {days === 1 ? '1 day' : `${days} days`}
          </p>
        </motion.div>
      </header>

      {groups.map((group) => (
        <section key={group.kind} className="flex flex-col gap-3">
          {group.title && (
            <motion.div variants={fadeUp}>
              <TargetGroupTitle>{group.title}</TargetGroupTitle>
            </motion.div>
          )}
          <ul className="flex flex-col gap-2">
            {group.items.map(({ target, now }) => {
              const start = startText(target)
              return (
                <motion.li key={target.id} variants={fadeUp} className="flex items-center gap-3 rounded-3xl bg-surface p-4">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm text-muted">{labelOf(target)}</div>
                    <div className="mt-0.5 text-lg font-semibold tabular-nums">
                      {start && (
                        <span className="text-muted">
                          {start}
                          <span aria-hidden> → </span>
                          <span className="sr-only"> to </span>
                        </span>
                      )}
                      {nowText(now)} {unitOf(target)}
                    </div>
                  </div>
                  <CircleCheckFill aria-hidden className="size-6 shrink-0 text-accent" />
                </motion.li>
              )
            })}
          </ul>
        </section>
      ))}

      {/* The same bottom bar as on the workout summary. */}
      <motion.div
        variants={fadeUp}
        className="sticky bottom-0 z-10 -mx-4 mt-auto bg-background px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+1rem)]"
      >
        <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-5 h-5 bg-linear-to-t from-background to-transparent" />
        <Button fullWidth size="lg" onPress={() => onDone(goal)}>
          Done
        </Button>
      </motion.div>
    </motion.div>
  )
}

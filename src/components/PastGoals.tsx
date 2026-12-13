import { ChevronDown, ChevronRight } from '@gravity-ui/icons'
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import type { Goal } from '../db/types'
import { datesText, resultText } from '../lib/goalText'
import { fadeUp, spring } from '../lib/motion'

/** Closed goals at the bottom of the Goals page, behind a heading that opens on tap. */
export function PastGoals({ goals, onOpen }: { goals: Goal[]; onOpen: (goal: Goal) => void }) {
  const [open, setOpen] = useState(false)

  return (
    <motion.section variants={fadeUp} initial="hidden" animate="show">
      <h2>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="flex h-12 w-full items-center gap-2 text-xs font-semibold tracking-wider text-muted uppercase"
        >
          Past goals · {goals.length}
          <motion.span animate={{ rotate: open ? 180 : 0 }} transition={spring.snappy} className="flex">
            <ChevronDown aria-hidden className="size-4" />
          </motion.span>
        </button>
      </h2>

      <AnimatePresence initial={false}>
        {open && (
          <motion.ul
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1, transition: spring.smooth }}
            exit={{ height: 0, opacity: 0, transition: { ...spring.smooth, opacity: { duration: 0.1 } } }}
            className="flex flex-col gap-2 overflow-hidden"
          >
            {goals.map((goal) => (
              <li key={goal.id}>
                <button
                  type="button"
                  onClick={() => onOpen(goal)}
                  className="flex w-full items-center gap-3 rounded-3xl bg-surface p-4 text-left transition-transform duration-150 active:scale-[0.98]"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{goal.name}</span>
                    <span className="mt-0.5 flex flex-wrap justify-between gap-x-3 text-sm text-muted tabular-nums">
                      <span>{datesText(goal)}</span>
                      <span>{resultText(goal)}</span>
                    </span>
                  </span>
                  <ChevronRight aria-hidden className="size-4 shrink-0 text-muted" />
                </button>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </motion.section>
  )
}

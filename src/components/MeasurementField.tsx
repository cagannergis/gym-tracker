import { Input } from '@heroui/react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useId, useState } from 'react'
import type { MeasurementKey } from '../db/types'
import { infoOf, parseValue, problemOf } from '../lib/measurementInfo'
import { spring } from '../lib/motion'

/** Digits with at most one decimal, after a comma or a dot. Other keystrokes are ignored. */
const TYPABLE = /^\d{0,3}([.,]\d?)?$/
/** A value that is too low may just be half typed ("8" of "82"), so wait this long before saying so. */
const TYPING_PAUSE_MS = 900

/** Input for one measured value, with its limits. Shared by the entry sheet and the editor of a past entry. */
export function MeasurementField({
  measurementKey,
  label,
  text,
  hint,
  onChange,
}: {
  measurementKey: MeasurementKey
  label: string
  text: string
  /** The latest value before this day, shown while the field is empty. */
  hint: string
  onChange: (text: string) => void
}) {
  const errorId = useId()
  const [pausedOn, setPausedOn] = useState(text)
  useEffect(() => {
    const timer = setTimeout(() => setPausedOn(text), TYPING_PAUSE_MS)
    return () => clearTimeout(timer)
  }, [text])

  const problem = text === '' ? null : problemOf(measurementKey, parseValue(text))
  const showError = problem === 'high' || (problem === 'low' && pausedOn === text)
  const { min, max, unit } = infoOf(measurementKey)

  return (
    <div>
      <Input
        aria-label={label}
        aria-invalid={showError || undefined}
        aria-describedby={showError ? errorId : undefined}
        value={text}
        onChange={(e) => TYPABLE.test(e.target.value) && onChange(e.target.value)}
        inputMode="decimal"
        autoComplete="off"
        placeholder={hint}
        className="h-10 w-full min-w-0 px-2 text-center tabular-nums aria-invalid:border-danger-soft-foreground"
      />
      <AnimatePresence initial={false}>
        {showError && (
          <motion.p
            id={errorId}
            role="status"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={spring.snappy}
            className="overflow-hidden text-center text-xs whitespace-nowrap text-danger-soft-foreground"
          >
            <span className="block pt-1">
              {min}–{max} {unit}
            </span>
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  )
}

import { Check } from '@gravity-ui/icons'
import { motion, useReducedMotion } from 'motion/react'
import { spring } from '../lib/motion'

/** Burst of dots around the check: 12 dots fly out and fade. Green and white only (blue means rest). */
const BURST = Array.from({ length: 12 }, (_, i) => {
  const angle = (i / 12) * Math.PI * 2
  const distance = i % 2 === 0 ? 64 : 52
  return { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance, green: i % 3 !== 2 }
})

/** A green check that pops in with a burst: a finished workout, a completed goal. */
export function CelebrationCheck() {
  const reduceMotion = useReducedMotion()
  return (
    <div className="relative flex size-24 items-center justify-center">
      {!reduceMotion &&
        BURST.map((dot, i) => (
          <motion.span
            key={i}
            aria-hidden
            initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
            animate={{ x: dot.x, y: dot.y, scale: [0, 1, 0.6], opacity: [1, 1, 0] }}
            transition={{ duration: 0.8, delay: 0.25, ease: 'easeOut' }}
            className={`absolute size-2 rounded-full ${dot.green ? 'bg-accent' : 'bg-foreground'}`}
          />
        ))}
      <motion.div
        initial={{ scale: 0, rotate: -45 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ ...spring.bouncy, delay: 0.15 }}
        className="flex size-20 items-center justify-center rounded-full bg-accent text-accent-foreground shadow-[0_0_48px_rgba(34,197,94,0.35)]"
      >
        <Check aria-hidden className="size-10" />
      </motion.div>
    </div>
  )
}

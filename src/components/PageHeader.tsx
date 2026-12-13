import { ChevronLeft } from '@gravity-ui/icons'
import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { pressScale } from '../lib/motion'
import { HEADER_TOP } from '../lib/pageHeader'

/**
 * Same look as the tab bar's capsule, with two differences: opaque (a blur under scrolling
 * content drops frames), and a smaller shadow, which would otherwise darken the text that
 * rests just below the capsule (e.g. the date on a history page).
 */
const CAPSULE = 'rounded-full border border-white/10 bg-surface shadow-[0_4px_12px_rgba(0,0,0,0.6)]'

interface PageHeaderProps {
  title: string
  /** Pages below a tab: a round back button left of the title. `label` says where it goes. */
  back?: { label: string; onPress: () => void }
  /** Optional element on the right, e.g. a RoundCapsuleButton. */
  action?: ReactNode
}

/**
 * The page title as a capsule floating at the top, with an optional back button and action
 * in the same row. The page scrolls underneath it. Use it as a direct child of the page's
 * outermost element, so it stays in place for the whole length of the page.
 *
 * It intentionally has no animation of its own (design decision): it simply moves with the
 * page transition.
 */
export function PageHeader({ title, back, action }: PageHeaderProps) {
  return (
    // The row ignores taps (pointer-events-none), so what's visible beside the capsules
    // stays tappable; only the buttons and the title capsule itself receive them.
    // Margin = sticky offset: the row starts where it sticks, so it never moves while scrolling.
    <header style={{ top: HEADER_TOP, marginTop: HEADER_TOP }} className="pointer-events-none sticky z-20 flex items-center gap-2">
      {/* Above the capsules, scrolled content fades into black instead of showing under the
          status bar (same as on the workout screen). */}
      <div
        aria-hidden
        className="absolute -inset-x-4 -top-24 bottom-1/2 bg-linear-to-b from-background from-75% to-transparent"
      />
      {back && (
        <RoundCapsuleButton label={back.label} onPress={back.onPress}>
          <ChevronLeft aria-hidden className="size-6" />
        </RoundCapsuleButton>
      )}
      {/* min-w-0 + truncate: a long workout name is cut off instead of pushing the buttons out. */}
      <div className={`pointer-events-auto relative flex h-13 min-w-0 items-center px-5 ${CAPSULE}`}>
        <h1 className="truncate text-3xl font-bold tracking-tight">{title}</h1>
      </div>
      {action && <div className="pointer-events-auto relative ml-auto flex shrink-0 items-center gap-2">{action}</div>}
    </header>
  )
}

interface RoundCapsuleButtonProps {
  /** Accessible name: the button only shows an icon. */
  label: string
  onPress: () => void
  children: ReactNode
}

/** Round icon button for the header row, as tall as the title capsule. */
export function RoundCapsuleButton({ label, onPress, children }: RoundCapsuleButtonProps) {
  return (
    <motion.button
      type="button"
      onClick={onPress}
      whileTap={{ scale: pressScale }}
      aria-label={label}
      className={`pointer-events-auto relative flex size-13 shrink-0 items-center justify-center text-foreground ${CAPSULE}`}
    >
      {children}
    </motion.button>
  )
}

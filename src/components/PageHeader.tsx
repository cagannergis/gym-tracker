import { ChevronLeft } from '@gravity-ui/icons'
import { motion, useIsPresent } from 'motion/react'
import { useContext, type ComponentType, type ReactNode, type SVGProps } from 'react'
import { createPortal } from 'react-dom'
import { pressScale } from '../lib/motion'
import { HEADER_TOP, HeaderLayerContext } from '../lib/pageHeader'

/**
 * Same look as the tab bar's capsule, with two differences: opaque (a blur under scrolling
 * content drops frames), and a smaller shadow, which would otherwise darken the text that
 * rests just below the capsule (e.g. the date on a history page).
 */
const CAPSULE = 'rounded-full border border-white/10 bg-surface shadow-[0_4px_12px_rgba(0,0,0,0.6)]'

export interface PageHeaderProps {
  title: string
  /** Pages below a tab: a round back button left of the title. `label` says where it goes. */
  back?: { label: string; onPress: () => void }
  /** Optional element on the right: a RoundCapsuleButton or TextCapsuleButton. */
  action?: ReactNode
}

/**
 * The page title as a capsule floating at the top, with an optional back button and action
 * in the same row. The page scrolls underneath it.
 *
 * The row is drawn (portal) into a fixed layer above the pages, not into the page itself:
 * when switching tabs the pages slide, but the capsule stays in place and only its text
 * changes (design decision). In the page it only leaves a gap of the same height.
 */
export function PageHeader(props: PageHeaderProps) {
  const layer = useContext(HeaderLayerContext)
  // false while this page is animating out: the next page's title has already taken over.
  const isPresent = useIsPresent()

  return (
    <>
      <div aria-hidden style={{ marginTop: HEADER_TOP }} className="h-13 shrink-0" />
      {layer && isPresent && createPortal(<HeaderRow {...props} />, layer)}
    </>
  )
}

function HeaderRow({ title, back, action }: PageHeaderProps) {
  return (
    // The row ignores taps (pointer-events-none), so what's visible beside the capsules
    // stays tappable; only the buttons and the title capsule itself receive them.
    // Pages below a tab load their data first, so their row arrives a moment later: it
    // fades in. Tab titles swap instantly.
    <motion.header
      initial={back ? { opacity: 0 } : false}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.15 }}
      className="pointer-events-none relative flex items-center gap-2"
    >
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
    </motion.header>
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

interface TextCapsuleButtonProps {
  label: string
  Icon: ComponentType<SVGProps<SVGSVGElement>>
  onPress: () => void
}

/** Icon + text button for the header row, as tall as the title capsule. */
export function TextCapsuleButton({ label, Icon, onPress }: TextCapsuleButtonProps) {
  return (
    <motion.button
      type="button"
      onClick={onPress}
      whileTap={{ scale: pressScale }}
      className={`pointer-events-auto relative flex h-13 shrink-0 items-center gap-2 px-5 font-semibold text-foreground ${CAPSULE}`}
    >
      <Icon aria-hidden className="size-5" />
      {label}
    </motion.button>
  )
}

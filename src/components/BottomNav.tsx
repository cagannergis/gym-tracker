import { Plus } from '@gravity-ui/icons'
import { AnimatePresence, motion, useReducedMotionConfig, useTransform, type MotionValue } from 'motion/react'
import { useState, type MouseEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router'
import { pressScale, spring } from '../lib/motion'
import { useGoalAlert } from '../lib/useGoalAlert'
import { useKeyboardOpen } from '../lib/useKeyboardOpen'
import { useTabDrag } from '../lib/useTabDrag'
import { isTabRoot, tabIndexOf, TABS, type Tab } from '../navigation'

/** Space between two tabs (px), the bar's `gap-1`. */
const TAB_GAP = 4

/**
 * Floating, pill-shaped tab bar (icons only) that hovers above the page content, with a
 * round + button next to it. The button stays in the same place on every tab; what it adds
 * depends on the tab (`add` in navigation.ts).
 *
 * The green highlight behind the active tab is a single element that slides between the
 * tabs. Touching it picks it up, so it can be dragged to another tab (see useTabDrag).
 *
 * While the on-screen keyboard is open the bar slides away, so it doesn't sit on top
 * of the content the user is typing into. It also slides away on pages below a tab
 * (e.g. the workout editor), which have their own bottom action instead.
 */
export function BottomNav() {
  const keyboardOpen = useKeyboardOpen()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const active = Math.max(0, tabIndexOf(pathname))
  const hidden = keyboardOpen || !isTabRoot(pathname)
  // The background blur is only on while the bar is visible and standing still: a blur
  // that moves has to be recomputed on every frame, which drops frames on phones (e.g.
  // while the bar slides away as the workout editor opens). Off during a drag too.
  const [moving, setMoving] = useState(true)
  const { position, drag, startDrag } = useTabDrag({
    active,
    count: TABS.length,
    hidden,
    onSelect: (i) => navigate(TABS[i].path),
  })
  const lifted = drag?.lifted ?? false
  const goalAlert = useGoalAlert()

  return (
    // The full-width wrapper ignores taps (pointer-events-none) so content next to the
    // floating bar stays scrollable/tappable; only the bar and the button receive taps.
    <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end gap-2 px-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]">
      <motion.nav
        aria-label="Main"
        initial={{ y: 96, opacity: 0 }}
        animate={hidden ? { y: 120, opacity: 0 } : { y: 0, opacity: 1 }}
        transition={{ ...spring.smooth, delay: 0.1 }}
        onAnimationStart={() => setMoving(true)}
        onAnimationComplete={() => setMoving(false)}
        aria-hidden={hidden || undefined}
        inert={hidden}
        className={`pointer-events-auto relative grid h-17 flex-1 grid-cols-4 gap-1 rounded-full border border-white/10 bg-surface/80 p-1.5 shadow-[0_12px_40px_rgba(0,0,0,0.7)] ${
          moving || hidden || drag ? '' : 'backdrop-blur-xl'
        }`}
      >
        <Highlight position={position} lifted={lifted} />
        {TABS.map((tab, i) => (
          <NavTab
            key={tab.path}
            tab={tab}
            active={i === active}
            highlighted={i === (drag?.over ?? active)}
            alert={tab.path === '/goals' ? goalAlert : null}
            onGrab={startDrag}
          />
        ))}
      </motion.nav>

      {/* Slides in a beat after the capsule. */}
      <motion.div
        initial={{ y: 96, opacity: 0 }}
        animate={hidden ? { y: 120, opacity: 0 } : { y: 0, opacity: 1 }}
        transition={{ ...spring.smooth, delay: 0.16 }}
        aria-hidden={hidden || undefined}
        inert={hidden}
        // Opaque black behind the button: when it's dimmed, the page must not show through.
        className="size-17 shrink-0 rounded-full bg-background shadow-[0_12px_40px_rgba(0,0,0,0.7)]"
      >
        <AddButton />
      </motion.div>
    </div>
  )
}

/** Size of the lifted highlight: sticks out of the bar by about the same amount on every side. */
const LIFTED_SCALE = 1.36

/** The green highlight. While held it grows past the bar's edges and gets a shadow. */
function Highlight({ position, lifted }: { position: MotionValue<number>; lifted: boolean }) {
  const reducedMotion = useReducedMotionConfig()
  // In tab widths (= its own width) plus gaps, so it needs no measuring and survives resizes.
  const x = useTransform(position, (p) => `calc(${p * 100}% + ${p * TAB_GAP}px)`)

  return (
    <motion.span
      aria-hidden
      style={{ x }}
      // Absolute, but placed in the grid's first cell: that cell is what inset-0 refers to.
      className="pointer-events-none absolute inset-0 col-start-1 col-end-2 row-start-1 row-end-2 will-change-transform"
    >
      <motion.span
        initial={false}
        animate={{ scale: lifted && !reducedMotion ? LIFTED_SCALE : 1 }}
        transition={spring.snappy}
        className="absolute inset-0"
      >
        {/* Opaque base while lifted, so the page doesn't show through where it's outside the bar. */}
        <span
          className={`absolute inset-0 rounded-full border border-white/10 bg-surface shadow-[0_8px_24px_rgba(0,0,0,0.8)] transition-opacity duration-150 ${
            lifted ? 'opacity-100' : 'opacity-0'
          }`}
        />
        <span className="absolute inset-0 rounded-full bg-accent-soft" />
      </motion.span>
    </motion.span>
  )
}

/** One tab: a link, plus drag-to-switch while it's the active one. */
function NavTab({
  tab: { path, label, Icon },
  active,
  highlighted,
  alert,
  onGrab,
}: {
  tab: Tab
  active: boolean
  /** The highlight is on this tab (during a drag that isn't always the active one). */
  highlighted: boolean
  /** Shows an orange dot on the icon; the words are for screen readers. */
  alert: string | null
  onGrab: (down: PointerEvent, step: number) => void
}) {
  const grab = {
    onPointerDown(e: ReactPointerEvent<HTMLElement>) {
      if (e.isPrimary && e.button === 0) onGrab(e.nativeEvent, e.currentTarget.offsetWidth + TAB_GAP)
    },
    // Holding still must not open the browser's link menu.
    onContextMenu: (e: MouseEvent) => e.preventDefault(),
  }

  return (
    <NavLink
      to={path}
      aria-label={alert ? `${label}, ${alert}` : label}
      // No native link drag or text selection. touch-none: the browser must not claim the
      // drag as a scroll.
      draggable={false}
      {...(active && grab)}
      className={`relative rounded-full outline-none select-none [-webkit-touch-callout:none] ${
        active ? 'touch-none' : ''
      }`}
    >
      <motion.span
        className="flex h-full items-center justify-center rounded-full"
        // The active tab's press feedback is its highlight lifting.
        whileTap={active ? undefined : { scale: pressScale }}
      >
        {/* The dot is part of the icon, above the highlight, so dragging that past it doesn't hide it. */}
        <span className="relative">
          <Icon
            aria-hidden
            className={`size-6 transition-colors duration-200 ${
              highlighted ? 'text-accent-soft-foreground' : 'text-muted'
            }`}
          />
          <AnimatePresence initial={false}>
            {alert && (
              <motion.span
                aria-hidden
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                exit={{ scale: 0 }}
                transition={spring.snappy}
                // The dark ring separates it from the icon it touches (orange next to green is only 1.3:1).
                className="absolute -top-1 -right-2 size-2.5 rounded-full bg-deadline ring-2 ring-surface"
              />
            )}
          </AnimatePresence>
        </span>
      </motion.span>
    </NavLink>
  )
}

/** The round +: adds whatever the current tab is about; dimmed on tabs that can't add yet. */
function AddButton() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { path, add } = TABS[Math.max(0, tabIndexOf(pathname))]
  const { to, state } = add

  return (
    <motion.button
      type="button"
      // Already there (New exercise on Exercises): no duplicate history entry for Back to step through.
      onClick={() => to && navigate(to, { state, replace: to === path })}
      disabled={!to}
      whileTap={to ? { scale: pressScale } : undefined}
      aria-label={add.label}
      className="pointer-events-auto flex size-full items-center justify-center rounded-full border border-white/10 bg-accent text-accent-foreground transition-opacity duration-200 disabled:opacity-55"
    >
      <Plus aria-hidden className="size-6" />
    </motion.button>
  )
}

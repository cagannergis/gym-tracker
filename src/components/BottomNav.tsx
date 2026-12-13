import { Plus } from '@gravity-ui/icons'
import { motion } from 'motion/react'
import { useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router'
import { pressScale, spring } from '../lib/motion'
import { useKeyboardOpen } from '../lib/useKeyboardOpen'
import { isTabRoot, tabIndexOf, TABS } from '../navigation'

/**
 * Floating, pill-shaped tab bar (icons only) that hovers above the page content, with a
 * round + button next to it. The button stays in the same place on every tab; what it adds
 * depends on the tab (`add` in navigation.ts).
 *
 * The green highlight behind the active tab is a single shared element (`layoutId`),
 * so motion animates it sliding from the old tab to the new one.
 *
 * While the on-screen keyboard is open the bar slides away, so it doesn't sit on top
 * of the content the user is typing into. It also slides away on pages below a tab
 * (e.g. the workout editor), which have their own bottom action instead.
 */
export function BottomNav() {
  const keyboardOpen = useKeyboardOpen()
  const { pathname } = useLocation()
  const hidden = keyboardOpen || !isTabRoot(pathname)
  // The background blur is only on while the bar is visible and standing still: a blur
  // that moves has to be recomputed on every frame, which drops frames on phones (e.g.
  // while the bar slides away as the workout editor opens).
  const [moving, setMoving] = useState(true)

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
        className={`pointer-events-auto grid h-17 flex-1 grid-cols-4 gap-1 rounded-full border border-white/10 bg-surface/80 p-1.5 shadow-[0_12px_40px_rgba(0,0,0,0.7)] ${
          moving || hidden ? '' : 'backdrop-blur-xl'
        }`}
      >
        {TABS.map(({ path, label, Icon }) => (
          <NavLink key={path} to={path} aria-label={label} className="rounded-full outline-none">
            {({ isActive }) => (
              <motion.span
                className="relative flex h-full items-center justify-center rounded-full"
                whileTap={{ scale: pressScale }}
              >
                {isActive && (
                  <motion.span
                    layoutId="bottom-nav-indicator"
                    className="absolute inset-0 rounded-full bg-accent-soft"
                    transition={spring.snappy}
                  />
                )}
                <Icon
                  aria-hidden
                  className={`relative size-6 transition-colors duration-200 ${
                    isActive ? 'text-accent-soft-foreground' : 'text-muted'
                  }`}
                />
              </motion.span>
            )}
          </NavLink>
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

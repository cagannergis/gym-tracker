import { Books, Person, TargetDart } from '@gravity-ui/icons'
import type { ComponentType, SVGProps } from 'react'
import { DumbbellIcon } from './components/DumbbellIcon'

export interface Tab {
  path: string
  label: string
  Icon: ComponentType<SVGProps<SVGSVGElement>>
  /**
   * What the round + button does on this tab: its accessible name and where it goes
   * (with optional router state). Without `to` the button is dimmed and disabled.
   */
  add: { label: string; to?: string; state?: unknown }
}

/** Router state for /exercises: open the "new exercise" sheet as the page appears. */
export const NEW_EXERCISE = { newExercise: true } as const

export function isNewExercise(state: unknown): boolean {
  return typeof state === 'object' && state !== null && 'newExercise' in state
}

/** Router state for /profile: open the "new measurement" sheet as the page appears. */
export const NEW_MEASUREMENT = { newMeasurement: true } as const

export function isNewMeasurement(state: unknown): boolean {
  return typeof state === 'object' && state !== null && 'newMeasurement' in state
}

/** Router state for /goals/new: start a new period for this goal, which has ended. */
export const newPeriodOf = (goalId: number) => ({ newPeriodOf: goalId })

export function endedGoalOf(state: unknown): number | undefined {
  if (typeof state !== 'object' || state === null || !('newPeriodOf' in state)) return undefined
  return Number(state.newPeriodOf)
}

/**
 * The tabs, left to right. The order also drives page-transition direction: moving to a
 * tab further right slides content in from the right.
 */
export const TABS: Tab[] = [
  {
    path: '/workouts',
    label: 'Workouts',
    Icon: DumbbellIcon,
    add: { label: 'New workout', to: '/workouts/new' },
  },
  {
    path: '/exercises',
    label: 'Exercises',
    Icon: Books,
    add: { label: 'New exercise', to: '/exercises', state: NEW_EXERCISE },
  },
  { path: '/goals', label: 'Goals', Icon: TargetDart, add: { label: 'New goal', to: '/goals/new' } },
  {
    path: '/profile',
    label: 'Profile',
    Icon: Person,
    add: { label: 'New measurement', to: '/profile', state: NEW_MEASUREMENT },
  },
]

/** Index of the tab that owns `pathname` (also matches nested paths like /workouts/3). -1 if none. */
export function tabIndexOf(pathname: string): number {
  return TABS.findIndex((t) => pathname === t.path || pathname.startsWith(`${t.path}/`))
}

/** true on a tab's own page (e.g. /workouts), false on pages below it (e.g. /workouts/3). */
export function isTabRoot(pathname: string): boolean {
  return TABS.some((t) => pathname === t.path)
}

/** How many levels deep a path is: /workouts = 1, /workouts/3 = 2. */
export function pathDepth(pathname: string): number {
  return pathname.split('/').filter(Boolean).length
}

/**
 * Navigation state meaning "only update the URL, keep the page on screen" (no page
 * transition). Pass it as `navigate(path, { replace: true, state: KEEP_VIEW })`.
 */
export const KEEP_VIEW = { keepView: true } as const

export function isKeepView(state: unknown): boolean {
  return typeof state === 'object' && state !== null && 'keepView' in state
}

import { useCallback, useRef } from 'react'
import { useBlocker, type BlockerFunction } from 'react-router'
import { isKeepView } from '../navigation'

export interface DiscardGuard {
  /** true while the question is open: a navigation is waiting for an answer. */
  isAsking: boolean
  keepEditing: () => void
  discard: () => void
  /** Call right before leaving on purpose (e.g. after a delete), so it doesn't ask. */
  allowLeaving: () => void
}

/**
 * Holds back leaving a page with unsaved changes (Back button, Android back gesture) until
 * the user has answered (see DiscardChangesDialog).
 *
 * `ownPath` is the path the page lives on. While the page animates out, the URL is already
 * the next one, so only navigations *away from this path* are guarded.
 */
export function useDiscardGuard(dirty: boolean, ownPath: string): DiscardGuard {
  const leaving = useRef(false)

  const shouldBlock = useCallback<BlockerFunction>(
    ({ currentLocation, nextLocation }) =>
      !leaving.current &&
      dirty &&
      !isKeepView(nextLocation.state) &&
      currentLocation.pathname === ownPath &&
      nextLocation.pathname !== ownPath,
    [dirty, ownPath],
  )
  const blocker = useBlocker(shouldBlock)

  const allowLeaving = () => {
    leaving.current = true
  }
  return {
    isAsking: blocker.state === 'blocked',
    keepEditing: () => blocker.reset?.(),
    discard: () => {
      allowLeaving()
      blocker.proceed?.()
    },
    allowLeaving,
  }
}

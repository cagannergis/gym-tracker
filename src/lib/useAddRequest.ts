import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { KEEP_VIEW } from '../navigation'

/**
 * For tabs whose round + button opens a sheet on the page itself: the button navigates here
 * with router state. Calls `open` once per navigation (even when already on this page), then
 * drops the state so going back to this history entry doesn't open the sheet again.
 * `isRequested` tells whether the router state is this page's request.
 */
export function useAddRequest(isRequested: (state: unknown) => boolean, open: () => void) {
  const location = useLocation()
  const navigate = useNavigate()
  const [handledKey, setHandledKey] = useState<string | null>(null)
  const requested = isRequested(location.state)
  if (requested && location.key !== handledKey) {
    setHandledKey(location.key)
    open()
  }
  useEffect(() => {
    if (requested) navigate(location.pathname, { replace: true, state: KEEP_VIEW })
  }, [requested, navigate, location.pathname])
}

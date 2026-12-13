import { useNavigate } from 'react-router'

/**
 * Back button of a page below a tab: steps back in the browser history, like Android's back.
 * If this is the app's first history entry (the page was opened by its URL, maybe through a
 * redirect), there's nothing in the app to step back to, so `parent` takes its place.
 *
 * `idx` is the entry's position, which React Router keeps in history.state. Unlike
 * `location.key === 'default'` it's still 0 after a `replace`, so going up twice from a
 * directly opened page (workout → history → Workouts) works too.
 */
export function useGoBack(parent: string): () => void {
  const navigate = useNavigate()
  return () => {
    const { idx } = (window.history.state ?? {}) as { idx?: number }
    if (idx) navigate(-1)
    else navigate(parent, { replace: true })
  }
}

import { useEffect, useState } from 'react'
import type { Day } from '../db/types'
import { dayOf } from './day'

/**
 * Today, and the next day once midnight has passed, for an app that's left open overnight.
 * Only re-renders when the day really changes.
 */
export function useToday(): Day {
  const [today, setToday] = useState(() => dayOf())

  useEffect(() => {
    const check = () => setToday(dayOf())
    const id = window.setInterval(check, 30_000)
    // Phones stop timers in the background: check right away when the app comes back.
    document.addEventListener('visibilitychange', check)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', check)
    }
  }, [])

  return today
}

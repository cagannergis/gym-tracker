import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import { addDays } from './day'
import { useToday } from './useToday'

/** The Goals tab gets its dot from this many days before a deadline. */
const ALERT_DAYS = 7

/**
 * Whether an open goal needs attention, in words (for screen readers; everyone else sees the
 * dot): its deadline is near, or has passed and the user hasn't decided yet. null = no.
 */
export function useGoalAlert(): string | null {
  const today = useToday()
  const deadlines = useLiveQuery(async () =>
    (await db.goals.toArray()).filter((g) => g.closedAt === undefined).map((g) => g.endDay),
  )
  if (deadlines?.some((day) => day < today)) return 'a deadline has passed'
  if (deadlines?.some((day) => day <= addDays(today, ALERT_DAYS))) return 'a deadline is near'
  return null
}

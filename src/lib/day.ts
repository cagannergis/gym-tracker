import type { Day } from '../db/types'

/** The local calendar day of a moment (default: today), e.g. "2026-12-13". */
export function dayOf(time: number = Date.now()): Day {
  const d = new Date(time)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** Local midnight at the start of a day, in epoch ms (`new Date(day)` would read it as UTC). */
export function startOfDay(day: Day): number {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d).getTime()
}

/** How many days `to` is after `from` (negative if it's before). Rounded: a day can have 23 or 25 hours. */
export const daysBetween = (from: Day, to: Day): number => Math.round((startOfDay(to) - startOfDay(from)) / 86_400_000)

/** The same date n months later, or that month's last day if it's shorter (Nov 30 + 3 → Feb 28). */
export function addMonths(day: Day, n: number): Day {
  const [y, m, d] = day.split('-').map(Number)
  const lastOfMonth = new Date(y, m + n, 0).getDate()
  return dayOf(new Date(y, m - 1 + n, Math.min(d, lastOfMonth)).getTime())
}

/** The same day moved by n days. */
export function addDays(day: Day, n: number): Day {
  const [y, m, d] = day.split('-').map(Number)
  return dayOf(new Date(y, m - 1, d + n).getTime())
}

/** A real calendar day written as "YYYY-MM-DD" ("2026-02-30" isn't one). */
export function isDay(v: unknown): v is Day {
  if (typeof v !== 'string' || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(v)) return false
  // Parsed as UTC, so the time zone can't shift the day; an impossible one rolls over or is invalid.
  const d = new Date(`${v}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v
}

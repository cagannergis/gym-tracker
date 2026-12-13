import type { Day } from '../db/types'
import { dayOf, startOfDay } from './day'

/** Formats a duration in seconds as m:ss, e.g. 90 → "1:30", 45 → "0:45". */
export function formatDuration(totalSec: number): string {
  const sec = Math.max(0, Math.round(totalSec))
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

/** Formats elapsed time in ms as m:ss, or h:mm:ss from one hour on, e.g. "24:13", "1:05:09". */
export function formatElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(total / 3600)
  if (h === 0) return formatDuration(total)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

/** Formats a set as weight x reps, e.g. "30x12", "62.5x8". */
export function formatSet(weightKg: number, reps: number): string {
  return `${weightKg}x${reps}`
}

/** A done set as "60 kg × 8", or its time for a time set, e.g. "1:00". */
export function formatSetResult(s: { weightKg: number | null; reps: number | null; durationSec?: number }): string {
  if (s.durationSec != null) return formatDuration(s.durationSec)
  return `${formatNumber(s.weightKg ?? 0)} kg × ${s.reps ?? 0}`
}

/** A workout's length in words, e.g. "48 min", "1 h 5 min" (seconds are dropped, minimum 1 min). */
export function formatMinutes(ms: number): string {
  const totalMin = Math.max(1, Math.round(ms / 60000))
  const h = Math.floor(totalMin / 60)
  const m = totalMin % 60
  if (h === 0) return `${m} min`
  return m === 0 ? `${h} h` : `${h} h ${m} min`
}

const numberFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 })

/** A number with thousands separators and at most one decimal, e.g. 2040 → "2,040", 697.5 → "697.5". */
export function formatNumber(n: number): string {
  return numberFormat.format(n)
}

/** How long ago a moment was, in calendar days: "today", "yesterday", "3 days ago". */
export function formatDaysAgo(at: number, now = Date.now()): string {
  const startOfDay = (ms: number) => new Date(ms).setHours(0, 0, 0, 0)
  const days = Math.round((startOfDay(now) - startOfDay(at)) / 86_400_000)
  if (days <= 0) return 'today'
  if (days === 1) return 'yesterday'
  return `${days} days ago`
}

/** A difference with its sign and at most one decimal: "+0.5", "−1.5", "±0". */
export function formatChange(diff: number): string {
  // Rounded first: 82.4 - 82.1 is 0.30000000000000426 in floating point.
  const rounded = Math.round(diff * 10) / 10
  if (rounded === 0) return '±0'
  return `${rounded > 0 ? '+' : '−'}${formatNumber(Math.abs(rounded))}`
}

/** A day in words: "Today", "Yesterday", "Sun, Dec 6", or with the year if it isn't this year. */
export function formatDay(day: Day): string {
  const at = startOfDay(day)
  // Not formatDaysAgo for today: it says "today" for every later day too (e.g. a deadline).
  if (day === dayOf()) return 'Today'
  if (formatDaysAgo(at) === 'yesterday') return 'Yesterday'
  const date = new Date(at)
  const year = date.getFullYear() === new Date().getFullYear() ? undefined : 'numeric'
  return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year })
}

/** Two days as a range: "Sep 1 – Dec 13", with the year on a day that isn't in this year. */
export function formatPeriod(from: Day, to: Day): string {
  const short = (day: Day) => {
    const date = new Date(startOfDay(day))
    const year = date.getFullYear() === new Date().getFullYear() ? undefined : 'numeric'
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year })
  }
  return `${short(from)} – ${short(to)}`
}

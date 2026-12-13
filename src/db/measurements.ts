import { sync } from '../sync/sync'
import { isValidMeasurement } from './backup'
import { db } from './db'
import { MEASUREMENT_KEYS } from './types'
import type { Day, MeasurementEntry, MeasurementKey, MeasurementValues } from './types'

/**
 * Saves what was measured on a day and returns the entry's id. If that day already has an
 * entry, the new values are merged into it: a value entered again replaces the old one, the
 * others stay.
 */
export async function saveMeasurements(day: Day, values: MeasurementValues): Promise<number> {
  const entered = withoutMissing(values)
  const id = await db.transaction('rw', db.measurements, async () => {
    const now = Date.now()
    const existing = await db.measurements.where('day').equals(day).first()
    const entry: MeasurementEntry = existing
      ? { ...existing, values: { ...existing.values, ...entered }, updatedAt: now }
      : { day, values: entered, createdAt: now, updatedAt: now }
    assertValid(entry, entered)
    return (await db.measurements.put(entry))!
  })
  void sync()
  return id
}

/**
 * Edits an entry: `values` becomes everything measured that day, so a value left out is
 * removed. The day itself doesn't change. Delete the entry instead of emptying it.
 */
export async function updateMeasurements(id: number, values: MeasurementValues): Promise<void> {
  await db.transaction('rw', db.measurements, async () => {
    const existing = await db.measurements.get(id)
    if (!existing) throw new Error('This entry no longer exists.')
    const entry = { ...existing, values: withoutMissing(values), updatedAt: Date.now() }
    assertValid(entry, entry.values)
    await db.measurements.put(entry)
  })
  void sync()
}

/**
 * Edits only some of an entry's values: `keys` are replaced by what `values` has for them
 * (a key missing there is removed) and everything else measured that day stays. If nothing
 * is left, the whole entry is deleted. Reading and writing are one transaction, so a value
 * saved in the meantime can't get lost.
 */
export async function replaceMeasurements(
  id: number,
  keys: readonly MeasurementKey[],
  values: MeasurementValues,
): Promise<void> {
  await db.transaction('rw', db.measurements, async () => {
    const existing = await db.measurements.get(id)
    if (!existing) throw new Error('This entry no longer exists.')
    const changed = { ...existing.values }
    for (const key of keys) changed[key] = values[key]
    const entry = { ...existing, values: withoutMissing(changed), updatedAt: Date.now() }
    if (Object.keys(entry.values).length === 0) {
      await db.measurements.delete(id)
      return
    }
    assertValid(entry, entry.values)
    await db.measurements.put(entry)
  })
  void sync()
}

export async function deleteMeasurements(id: number): Promise<void> {
  await db.measurements.delete(id)
}

export interface LatestValue {
  value: number
  day: Day
  /** The value before that of the same measurement; missing if it was only measured once. */
  previous?: number
}

/**
 * The newest value of every measurement; ones never taken are missing. With `before`, only
 * days earlier than that one count.
 */
export async function getLatestValues(before?: Day): Promise<Partial<Record<MeasurementKey, LatestValue>>> {
  const latest: Partial<Record<MeasurementKey, LatestValue>> = {}
  const days = before === undefined ? db.measurements.orderBy('day') : db.measurements.where('day').below(before)
  // Newest day first, stopping as soon as everything has been found.
  await days
    .reverse()
    .until(() => MEASUREMENT_KEYS.every((key) => latest[key]?.previous !== undefined))
    .each(({ day, values }) => {
      for (const key of MEASUREMENT_KEYS) {
        const value = values[key]
        if (value === undefined) continue
        const newest = latest[key]
        if (!newest) latest[key] = { value, day }
        else newest.previous ??= value
      }
    })
  return latest
}

/** Drops keys set to undefined, so "not measured" is always a missing key. */
const withoutMissing = (values: MeasurementValues): MeasurementValues =>
  Object.fromEntries(Object.entries(values).filter(([, v]) => v !== undefined))

/** Same check as restoring a backup, so nothing is ever saved that a restore would refuse. */
function assertValid(entry: MeasurementEntry, entered: MeasurementValues) {
  if (Object.keys(entered).length === 0 || !isValidMeasurement(entry)) throw new Error('Invalid measurements.')
}

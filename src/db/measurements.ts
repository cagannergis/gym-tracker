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

export async function deleteMeasurements(id: number): Promise<void> {
  await db.measurements.delete(id)
}

export interface LatestValue {
  value: number
  day: Day
}

/** The newest value of every measurement; ones never taken are missing. */
export async function getLatestValues(): Promise<Partial<Record<MeasurementKey, LatestValue>>> {
  const latest: Partial<Record<MeasurementKey, LatestValue>> = {}
  // Newest day first, stopping as soon as every measurement has been found.
  await db.measurements
    .orderBy('day')
    .reverse()
    .until(() => MEASUREMENT_KEYS.every((key) => latest[key]))
    .each(({ day, values }) => {
      for (const key of MEASUREMENT_KEYS) {
        const value = values[key]
        if (value !== undefined) latest[key] ??= { value, day }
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

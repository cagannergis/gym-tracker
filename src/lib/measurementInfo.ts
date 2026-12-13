import { PAIRED_MEASUREMENTS, SINGLE_MEASUREMENTS } from '../db/types'
import type { MeasurementKey, PairedMeasurement, SingleMeasurement } from '../db/types'

/** What a person would call one measurement: "arm" covers both the left and the right arm. */
export type Measurement = SingleMeasurement | PairedMeasurement

interface MeasurementInfo {
  label: string
  unit: 'kg' | '%' | 'cm'
  /** Values outside this range are taken for typos (824 instead of 82.4). Only the forms check it. */
  min: number
  max: number
}

const limb = { unit: 'cm', min: 15, max: 80 } as const
const trunk = { unit: 'cm', min: 30, max: 200 } as const

export const MEASUREMENT_INFO: Record<Measurement, MeasurementInfo> = {
  bodyWeight: { label: 'Body weight', unit: 'kg', min: 30, max: 250 },
  bodyFat: { label: 'Body fat', unit: '%', min: 3, max: 60 },
  neck: { label: 'Neck', ...limb },
  shoulders: { label: 'Shoulders', ...trunk },
  chest: { label: 'Chest', ...trunk },
  waist: { label: 'Waist', ...trunk },
  hips: { label: 'Hips', ...trunk },
  arm: { label: 'Arm', ...limb },
  forearm: { label: 'Forearm', ...limb },
  thigh: { label: 'Thigh', ...trunk },
  calf: { label: 'Calf', ...limb },
}

export const isMeasurement = (name: string | undefined): name is Measurement =>
  [...SINGLE_MEASUREMENTS, ...PAIRED_MEASUREMENTS].some((m) => m === name)

export const isPaired = (m: Measurement): m is PairedMeasurement => PAIRED_MEASUREMENTS.some((p) => p === m)

/** The stored values behind a measurement: one, or left and right. */
export const keysOf = (m: Measurement): MeasurementKey[] => (isPaired(m) ? [`${m}Left`, `${m}Right`] : [m])

/** Limits are the same for both sides of a paired measurement. */
export const infoOf = (key: MeasurementKey) => MEASUREMENT_INFO[key.replace(/(Left|Right)$/, '') as Measurement]

/** "82,4" or "82.4" → 82.4 (a Turkish keyboard's decimal key is a comma). A lone "," is NaN. */
export const parseValue = (text: string) => Number(text.replace(',', '.'))

/** Whether a typed value is outside the limits. */
export function problemOf(key: MeasurementKey, value: number): 'low' | 'high' | null {
  const { min, max } = infoOf(key)
  if (value > max) return 'high'
  return value >= min ? null : 'low' // NaN is 'low' too: not a number yet
}

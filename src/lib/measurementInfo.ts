import type { PairedMeasurement, SingleMeasurement } from '../db/types'

interface MeasurementInfo {
  label: string
  unit: 'kg' | '%' | 'cm'
  /** Values outside this range are taken for typos (824 instead of 82.4). Only the entry form checks it. */
  min: number
  max: number
}

const limb = { unit: 'cm', min: 15, max: 80 } as const
const trunk = { unit: 'cm', min: 30, max: 200 } as const

export const MEASUREMENT_INFO: Record<SingleMeasurement | PairedMeasurement, MeasurementInfo> = {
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

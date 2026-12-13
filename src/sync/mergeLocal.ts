import type { Backup } from '../db/backup'
import type { Exercise, Goal, MeasurementEntry } from '../db/types'

/** What can already be on a phone that hasn't downloaded the cloud copy yet. */
export interface LocalRecords {
  /** Only used to find the exercise a lift target points at. */
  exercises: Exercise[]
  measurements: MeasurementEntry[]
  goals: Goal[]
}

/**
 * Adds measurements and goals entered on a fresh install, before signing in, to the cloud
 * copy about to replace this phone's data (changes `cloud` in place), so neither side is lost.
 * - The same day on both sides becomes one entry; the phone's values win.
 * - Goals are added. The same goal on both sides (same creation time) is kept once, as it is
 *   on the phone.
 * Ids are only unique per install, so added records get new ones.
 */
export function mergeLocal(cloud: Backup['data'], local: LocalRecords): void {
  for (const entry of local.measurements) {
    const same = cloud.measurements.find((m) => m.day === entry.day)
    if (same) {
      same.values = { ...same.values, ...entry.values }
      same.updatedAt = Math.max(same.updatedAt, entry.updatedAt)
    } else {
      cloud.measurements.push({ ...entry, id: nextId(cloud.measurements) })
    }
  }

  for (const goal of local.goals) {
    const targets = goal.targets.map((t) =>
      t.kind === 'lift' ? { ...t, exerciseId: cloudExerciseId(cloud, local, t.exerciseId, t.exerciseName) } : t,
    )
    const same = cloud.goals.findIndex((g) => g.createdAt === goal.createdAt)
    if (same >= 0) cloud.goals[same] = { ...goal, targets, id: cloud.goals[same].id }
    else cloud.goals.push({ ...goal, targets, id: nextId(cloud.goals) })
  }
}

/**
 * The id a lift target's exercise has in the cloud copy. Matched by name, because the same id
 * can be another exercise there. One the cloud doesn't have (added on this phone) is added.
 */
function cloudExerciseId(cloud: Backup['data'], local: LocalRecords, id: number, snapshot: string): number {
  const exercise = local.exercises.find((e) => e.id === id)
  const name = (exercise?.name ?? snapshot).toLowerCase()
  const match = cloud.exercises.find((e) => e.name.toLowerCase() === name)
  if (match) return match.id!
  if (!exercise) return id // deleted on this phone too; the goal still shows the name snapshot
  const added = { ...exercise, id: nextId(cloud.exercises) }
  cloud.exercises.push(added)
  return added.id
}

const nextId = (rows: { id?: number }[]) => rows.reduce((max, r) => Math.max(max, r.id!), 0) + 1

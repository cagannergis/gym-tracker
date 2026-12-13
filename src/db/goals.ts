import { sync } from '../sync/sync'
import { isValidGoal } from './backup'
import { db } from './db'
import type { Goal, GoalTarget } from './types'

// Omit on a union keeps only the shared fields; this applies it to each kind of target.
type WithOptionalId<T> = T extends GoalTarget ? Omit<T, 'id'> & { id?: number } : never

/** A target as entered: one without an id is new and gets one when the goal is saved. */
export type GoalTargetDraft = WithOptionalId<GoalTarget>

export interface GoalDraft extends Pick<Goal, 'name' | 'startDay' | 'endDay'> {
  targets: GoalTargetDraft[]
}

/** Creates a goal. Returns its id. */
export async function createGoal(draft: GoalDraft): Promise<number> {
  const id = await db.transaction('rw', db.goals, db.exercises, async () => {
    const now = Date.now()
    const { name, startDay, endDay } = draft
    const goal: Goal = { name, startDay, endDay, targets: withIds(draft.targets, []), createdAt: now, updatedAt: now }
    await assertValid(goal, [])
    return (await db.goals.add(goal))!
  })
  void sync()
  return id
}

/**
 * Updates the given fields of a goal. `targets` is the whole new list: targets keep their id
 * and reachedAt if they're passed along. `closedAt: undefined` opens a closed goal again.
 */
export async function updateGoal(id: number, changes: Partial<GoalDraft> & { closedAt?: number }): Promise<void> {
  await db.transaction('rw', db.goals, db.exercises, async () => {
    const existing = await db.goals.get(id)
    if (!existing) throw new Error('This goal no longer exists.')
    const { targets, ...fields } = changes
    const goal: Goal = {
      ...existing,
      ...fields,
      targets: targets ? withIds(targets, existing.targets) : existing.targets,
      updatedAt: Date.now(),
    }
    if (goal.closedAt === undefined) delete goal.closedAt
    await assertValid(goal, existing.targets)
    await db.goals.put(goal)
  })
  void sync()
}

/**
 * Writes down that targets were reached, so they stay ticked whatever happens later. A target
 * that is already ticked keeps its first date.
 */
export async function markReached(id: number, reached: { targetId: number; at: number }[]): Promise<void> {
  await db.transaction('rw', db.goals, async () => {
    const goal = await db.goals.get(id)
    if (!goal) return
    const at = new Map(reached.map((r) => [r.targetId, r.at]))
    const targets = goal.targets.map((t) =>
      t.reachedAt === undefined && at.has(t.id) ? { ...t, reachedAt: at.get(t.id) } : t,
    )
    await db.goals.put({ ...goal, targets, updatedAt: Date.now() })
  })
  void sync()
}

export async function deleteGoal(id: number): Promise<void> {
  await db.goals.delete(id)
}

/** Numbers new targets after the highest id in the saved goal and the new list, so ids never clash. */
function withIds(drafts: GoalTargetDraft[], existing: GoalTarget[]): GoalTarget[] {
  let last = Math.max(0, ...drafts.map((t) => t.id ?? 0), ...existing.map((t) => t.id))
  return drafts.map((t) => ({ ...t, id: t.id ?? ++last }) as GoalTarget)
}

/**
 * Same check as restoring a backup, so nothing is ever saved that a restore would refuse.
 * New lift targets can't be for time exercises. Existing ones aren't checked again: the
 * exercise may have been changed or deleted since, and the goal must stay editable.
 */
async function assertValid(goal: Goal, existing: GoalTarget[]) {
  if (!isValidGoal(goal)) throw new Error('Invalid goal.')
  const known = new Set(existing.map((t) => t.id))
  for (const t of goal.targets) {
    if (t.kind !== 'lift' || known.has(t.id)) continue
    const exercise = await db.exercises.get(t.exerciseId)
    if (exercise?.tracking === 'time') throw new Error("A time exercise can't have a weight target.")
  }
}

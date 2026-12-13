import { dayOf, startOfDay } from '../lib/day'
import { closedTargets, type GoalData } from '../lib/goalProgress'
import { sync } from '../sync/sync'
import { isValidGoal } from './backup'
import { db } from './db'
import type { Day, Goal, GoalTarget } from './types'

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
    return addGoal(draft)
  })
  void sync()
  return id
}

/**
 * Starts a new period for a goal that ended: creates the new goal and closes the old one. One
 * transaction, so there's never only half of it. Returns the new goal's id.
 */
export async function startNewPeriod(endedId: number, draft: GoalDraft): Promise<number> {
  const id = await db.transaction('rw', db.goals, db.exercises, db.measurements, db.sessions, async () => {
    await close(endedId)
    return addGoal(draft)
  })
  void sync()
  return id
}

/** Moves a goal to Past goals and writes down its result. It can't be edited afterwards. */
export async function closeGoal(id: number): Promise<void> {
  await db.transaction('rw', db.goals, db.measurements, db.sessions, () => close(id))
  void sync()
}

/** What can count for goals that start on `from` or later. */
export async function loadGoalData(from: Day): Promise<GoalData> {
  const [measurements, sessions] = await Promise.all([
    db.measurements.where('day').aboveOrEqual(from).toArray(),
    db.sessions
      .where('startedAt')
      .aboveOrEqual(startOfDay(from))
      .filter((s) => s.finishedAt !== null)
      .toArray(),
  ])
  return { measurements, sessions }
}

/** Runs inside the caller's transaction. */
async function addGoal({ name, startDay, endDay, targets }: GoalDraft): Promise<number> {
  const now = Date.now()
  const goal: Goal = { name, startDay, endDay, targets: withIds(targets, []), createdAt: now, updatedAt: now }
  await assertValid(goal, [])
  return (await db.goals.add(goal))!
}

/** Runs inside the caller's transaction. A goal that is already closed keeps its result. */
async function close(id: number) {
  const goal = await db.goals.get(id)
  if (!goal || goal.closedAt !== undefined) return
  const now = Date.now()
  const closed: Goal = {
    ...goal,
    targets: closedTargets(goal, await loadGoalData(goal.startDay)),
    closedAt: now,
    updatedAt: now,
  }
  if (!isValidGoal(closed)) throw new Error('Invalid goal.')
  await db.goals.put(closed)
}

/**
 * Updates the given fields of a goal. `targets` is the whole new list: targets keep their id
 * and reachedAt if they're passed along. New ones count from today on (see addedDay).
 */
export async function updateGoal(id: number, changes: Partial<GoalDraft>): Promise<void> {
  await db.transaction('rw', db.goals, db.exercises, async () => {
    const existing = await db.goals.get(id)
    if (!existing || existing.closedAt !== undefined) throw new Error('This goal no longer exists or is closed.')
    const today = dayOf()
    const { targets, ...fields } = changes
    const goal: Goal = {
      ...existing,
      ...fields,
      targets: targets
        ? withIds(
            targets.map((t) =>
              t.id === undefined && t.kind !== 'workouts' && today > existing.startDay ? { ...t, addedDay: today } : t,
            ),
            existing.targets,
          )
        : existing.targets,
      updatedAt: Date.now(),
    }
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

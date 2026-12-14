import type { GoalTarget } from '../db/types'

type Kind = GoalTarget['kind']

/** The groups a goal's targets are shown in, in this order (user decision). */
const GROUPS: { kind: Kind; title: string }[] = [
  { kind: 'lift', title: 'Lifts' },
  { kind: 'measurement', title: 'Measurements' },
  { kind: 'workouts', title: 'Workouts' },
]

export interface TargetGroup<T> {
  kind: Kind
  /** null when the goal has only one kind of target: there's nothing to tell apart then. */
  title: string | null
  items: T[]
}

/**
 * Splits targets (or anything with their kind, like the form's drafts) by kind. Only for
 * display: the goal keeps its own order, and so does each group. Empty groups are left out.
 */
export function groupTargets<T extends { kind: Kind }>(targets: T[]): TargetGroup<T>[] {
  const groups = GROUPS.map(({ kind, title }) => ({ kind, title, items: targets.filter((t) => t.kind === kind) })).filter(
    (g) => g.items.length > 0,
  )
  return groups.length > 1 ? groups : groups.map((g) => ({ ...g, title: null }))
}

/** "Lifts · 2 of 6". Without the count for workouts: there's never more than one of those. */
export function titleWithReached({ kind, title }: TargetGroup<unknown>, reached: number, total: number): string {
  return kind === 'workouts' ? title! : `${title} · ${reached} of ${total}`
}

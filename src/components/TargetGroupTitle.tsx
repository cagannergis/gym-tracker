import type { ReactNode } from 'react'

/** Small heading above one kind of targets: on the goal cards, in the celebration and the result. */
export function TargetGroupTitle({ children }: { children: ReactNode }) {
  return <h3 className="text-xs font-semibold tracking-wider text-muted uppercase tabular-nums">{children}</h3>
}

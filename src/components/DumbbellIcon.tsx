import type { SVGProps } from 'react'

/**
 * A dumbbell, drawn to match @gravity-ui/icons (which has none): same 16×16 grid,
 * 1.5 stroke, rounded ends and `currentColor`.
 */
export function DumbbellIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={16} height={16} fill="none" viewBox="0 0 16 16" {...props}>
      <g stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
        {/* Handle, the two big plates, then the small outer ones. */}
        <path d="M5.25 8h5.5" />
        <rect x={2.75} y={3.5} width={2.5} height={9} rx={1} />
        <rect x={10.75} y={3.5} width={2.5} height={9} rx={1} />
        <path d="M.75 6.75v2.5M15.25 6.75v2.5" />
      </g>
    </svg>
  )
}

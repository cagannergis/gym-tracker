import { motion } from 'motion/react'
import { useId } from 'react'
import type { Day } from '../db/types'
import { dayOf, startOfDay } from '../lib/day'
import { formatNumber } from '../lib/format'

export interface ChartSeries {
  /** Which side of a paired measurement this is; missing for a single one. */
  side?: 'Left' | 'Right'
  /** Oldest first. */
  points: { day: Day; value: number }[]
}

interface Props {
  label: string
  unit: string
  series: ChartSeries[]
  /** The value an open goal aims for: a green dashed line. */
  target?: number
}

// Drawn 1:1 on a 375px wide phone; the viewBox scales it to other widths.
const WIDTH = 303
const HEIGHT = 208
/** Room for the values on the left and the dates below. */
const PLOT = { left: 40, top: 8, bottom: HEIGHT - 28 }
/** Room for "L" and "R" on the right. */
const SIDE_LABEL_WIDTH = 20

/** Two sides must be told apart without colour: solid line + full dots, dashed line + hollow dots. */
const RIGHT_DASH = '5 4'
const TARGET_DASH = '8 5'

/**
 * Line chart of one measurement over all its entries (hand-drawn SVG). It only shows the
 * direction: it isn't interactive, the exact values are in the list below it (design
 * decision). Needs at least two different days.
 */
export function MeasurementChart({ label, unit, series, target }: Props) {
  const clipId = useId()
  const right = series.length > 1 ? WIDTH - SIDE_LABEL_WIDTH : WIDTH
  const all = series.flatMap((s) => s.points)
  const times = all.map((p) => startOfDay(p.day))
  const first = Math.min(...times)
  const last = Math.max(...times)

  const values = all.map((p) => p.value)
  const ticks = valueTicks(target === undefined ? values : [...values, target])
  const [low, high] = [ticks[0], ticks.at(-1)!]

  const x = (day: Day) => PLOT.left + 6 + ((startOfDay(day) - first) / (last - first)) * (right - PLOT.left - 12)
  const y = (value: number) => PLOT.bottom - ((value - low) / (high - low)) * (PLOT.bottom - PLOT.top)

  // Years of entries get smaller dots, so they don't melt into one thick line.
  const radius = Math.min(4, Math.max(2, 100 / Math.max(...series.map((s) => s.points.length))))
  // Larger dots get an outline in the card's colour, so those of neighbouring days stay apart.
  const outline = radius >= 3 ? 3 : 0
  // Right first: where both sides have the same value, the full left dot sits inside the right ring.
  const drawn = [...series].reverse()

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      role="img"
      aria-label={describe(label, unit, series, target)}
      className="w-full text-xs tabular-nums"
    >
      {ticks.map((value) => (
        <g key={value}>
          <line x1={PLOT.left} x2={right} y1={y(value)} y2={y(value)} className="stroke-white/10" />
          {/* The target's own value wins where the two would overlap. */}
          {(target === undefined || Math.abs(y(value) - y(target)) >= 14) && (
            <text x={PLOT.left - 8} y={y(value)} dy="0.35em" textAnchor="end" className="fill-muted">
              {formatNumber(value)}
            </text>
          )}
        </g>
      ))}

      {dateLabels(first, last).map(({ day, text, anchor }) => (
        <text
          key={day}
          x={anchor === 'start' ? PLOT.left : anchor === 'end' ? WIDTH : x(day)}
          y={HEIGHT - 6}
          textAnchor={anchor}
          className="fill-muted"
        >
          {text}
        </text>
      ))}

      {target !== undefined && (
        <g>
          <line
            x1={PLOT.left}
            x2={right}
            y1={y(target)}
            y2={y(target)}
            strokeWidth={2}
            strokeDasharray={TARGET_DASH}
            className="stroke-accent"
          />
          <text
            x={PLOT.left - 8}
            y={y(target)}
            dy="0.35em"
            textAnchor="end"
            className="fill-accent-soft-foreground font-semibold"
          >
            {formatNumber(target)}
          </text>
        </g>
      )}

      {/* The data appears from left to right once, as the page opens. */}
      <clipPath id={clipId}>
        <motion.rect
          width={WIDTH}
          height={HEIGHT}
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 0.6, delay: 0.2, ease: 'easeInOut' }}
          style={{ originX: 0 }}
        />
      </clipPath>
      <g clipPath={`url(#${clipId})`}>
        {drawn.map(({ side, points }) => (
          <polyline
            key={side ?? ''}
            points={points.map((p) => `${x(p.day)},${y(p.value)}`).join(' ')}
            fill="none"
            strokeWidth={2}
            strokeLinejoin="round"
            strokeDasharray={side === 'Right' ? RIGHT_DASH : undefined}
            className={side === 'Right' ? 'stroke-muted' : 'stroke-foreground'}
          />
        ))}
        {drawn.map(({ side, points }) =>
          points.map((p) =>
            side === 'Right' ? (
              <circle
                key={`${side}${p.day}`}
                cx={x(p.day)}
                cy={y(p.value)}
                r={radius + 0.5}
                strokeWidth={1.5}
                className="fill-surface stroke-muted"
              />
            ) : (
              <circle
                key={p.day}
                cx={x(p.day)}
                cy={y(p.value)}
                r={side ? radius - 0.5 : radius}
                strokeWidth={side ? 0 : outline}
                paintOrder="stroke"
                className="fill-foreground stroke-surface"
              />
            ),
          ),
        )}
        {sideLabels(series, x, y).map((l) => (
          // The outline in the card's colour keeps the letter readable if a line runs behind it.
          <text
            key={l.side}
            x={l.x}
            y={l.y}
            dy="0.35em"
            strokeWidth={4}
            paintOrder="stroke"
            className="fill-foreground stroke-surface font-semibold"
          >
            {l.side[0]}
          </text>
        ))}
      </g>
    </svg>
  )
}

/** A short piece of a line as it looks in the chart, shown next to its name above it. */
export function LineSample({ kind }: { kind: 'Left' | 'Right' | 'Target' }) {
  return (
    <svg aria-hidden viewBox="0 0 26 10" className="h-2.5 w-6.5 shrink-0">
      <line
        x1={0}
        x2={26}
        y1={5}
        y2={5}
        strokeWidth={2}
        strokeDasharray={kind === 'Left' ? undefined : kind === 'Right' ? RIGHT_DASH : TARGET_DASH}
        className={kind === 'Left' ? 'stroke-foreground' : kind === 'Right' ? 'stroke-muted' : 'stroke-accent'}
      />
      {kind === 'Left' && <circle cx={13} cy={5} r={3.5} className="fill-foreground" />}
      {kind === 'Right' && <circle cx={13} cy={5} r={4} strokeWidth={1.5} className="fill-surface stroke-muted" />}
    </svg>
  )
}

/** Distances between gridlines, smallest first. */
const STEPS = [0.5, 1, 2, 5, 10, 20, 50]
/** The chart always covers at least this much, so a 0.1 change doesn't look like a cliff. */
const MIN_SPAN = 2

/** Round values from just below the lowest to just above the highest one (not from zero). */
function valueTicks(values: number[]): number[] {
  let min = Math.min(...values)
  let max = Math.max(...values)
  const missing = MIN_SPAN - (max - min)
  if (missing > 0) {
    min -= missing / 2
    max += missing / 2
  }
  const step = STEPS.find((s) => (max - min) / s <= 4) ?? 100
  const from = Math.floor(min / step)
  const to = Math.ceil(max / step)
  return Array.from({ length: to - from + 1 }, (_, i) => (from + i) * step)
}

/** The first and the last day, and the one in the middle if there is one. */
function dateLabels(first: number, last: number) {
  const thisYear = new Date().getFullYear()
  const showYear = new Date(first).getFullYear() !== thisYear || new Date(last).getFullYear() !== thisYear
  const at = (time: number, anchor: 'start' | 'middle' | 'end') => ({
    day: dayOf(time),
    anchor,
    text: new Date(time).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: showYear ? 'numeric' : undefined,
    }),
  })
  const labels = [at(first, 'start'), at((first + last) / 2, 'middle'), at(last, 'end')]
  return labels.filter((l, i) => i !== 1 || l.day !== labels[0].day)
}

/** "L" and "R" right after the last dot of each line, moved apart if they would overlap. */
function sideLabels(series: ChartSeries[], x: (day: Day) => number, y: (value: number) => number) {
  const labels = series.flatMap(({ side, points }) => {
    const end = points.at(-1)
    return side && end ? [{ side, x: x(end.day) + 10, y: y(end.value) }] : []
  })
  if (labels.length === 2 && Math.abs(labels[0].x - labels[1].x) < 12) {
    const [upper, lower] = labels[0].y <= labels[1].y ? labels : [labels[1], labels[0]]
    const overlap = 14 - (lower.y - upper.y)
    if (overlap > 0) {
      upper.y -= overlap / 2
      lower.y += overlap / 2
    }
  }
  return labels
}

/** The chart in words, for screen readers. */
function describe(label: string, unit: string, series: ChartSeries[], target?: number): string {
  const date = (day: Day) =>
    new Date(startOfDay(day)).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
  const parts = series
    .filter((s) => s.points.length > 0)
    .map(({ side, points }) => {
      const [start, end] = [points[0], points.at(-1)!]
      const name = side ? `${side} ` : ''
      if (points.length === 1) return `${name}${formatNumber(start.value)} ${unit} on ${date(start.day)}.`
      const values = points.map((p) => p.value)
      return (
        `${name}from ${formatNumber(start.value)} ${unit} on ${date(start.day)} ` +
        `to ${formatNumber(end.value)} ${unit} on ${date(end.day)}, ${points.length} entries, ` +
        `lowest ${formatNumber(Math.min(...values))}, highest ${formatNumber(Math.max(...values))}.`
      )
    })
  if (target !== undefined) parts.push(`Target: ${formatNumber(target)} ${unit}.`)
  return `${label} over time: ${parts.join(' ')}`
}

import { useLiveQuery } from 'dexie-react-hooks'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { Navigate, useParams } from 'react-router'
import { LineSample, MeasurementChart, type ChartSeries } from '../components/MeasurementChart'
import { MeasurementEntrySheet } from '../components/MeasurementEntrySheet'
import { Page } from '../components/Page'
import { db } from '../db/db'
import type { Goal, MeasurementEntry, MeasurementKey } from '../db/types'
import { dayOf, startOfDay } from '../lib/day'
import { FIRST_PAINT_ROWS, useWarmUp } from '../lib/exerciseList'
import { formatDay, formatDaysAgo, formatNumber } from '../lib/format'
import { isMeasurement, isPaired, keysOf, MEASUREMENT_INFO, type Measurement } from '../lib/measurementInfo'
import { fadeUp, spring, stagger } from '../lib/motion'
import { useGoBack } from '../lib/useGoBack'

/** /profile/measurements/:measurement — one body measurement, e.g. "waist" or "arm". */
export function MeasurementPage() {
  const { measurement } = useParams()
  return isMeasurement(measurement) ? (
    <MeasurementDetail measurement={measurement} />
  ) : (
    <Navigate to="/profile" replace />
  )
}

/**
 * The latest value (and an open goal's target), a chart over all entries, and the entries
 * themselves, newest first; tap one to edit or delete it.
 */
function MeasurementDetail({ measurement }: { measurement: Measurement }) {
  const { label, unit } = MEASUREMENT_INFO[measurement]
  const keys = keysOf(measurement)
  const goBack = useGoBack('/profile')
  const warm = useWarmUp()
  const [editing, setEditing] = useState<MeasurementEntry | undefined>()
  const [sheetOpen, setSheetOpen] = useState(false)

  const data = useLiveQuery(async () => {
    const [days, goals] = await Promise.all([
      db.measurements.orderBy('day').reverse().toArray(),
      db.goals.toArray(),
    ])
    return {
      // Newest first; only the days on which this was measured.
      entries: days.filter((d) => keysOf(measurement).some((key) => d.values[key] !== undefined)),
      target: targetOf(goals, measurement),
    }
  }, [measurement])

  // Nothing (left) to show: back to Profile. The ref keeps it to a single step back.
  const isEmpty = data?.entries.length === 0
  const hasLeft = useRef(false)
  useEffect(() => {
    if (!isEmpty || hasLeft.current) return
    hasLeft.current = true
    goBack()
  })

  const { entries = [], target } = data ?? {}
  const oldestFirst = [...entries].reverse()
  const series = keys.map((key, i): ChartSeries => ({
    side: isPaired(measurement) ? (['Left', 'Right'] as const)[i] : undefined,
    points: oldestFirst.flatMap(({ day, values }) => {
      const value = values[key]
      return value === undefined ? [] : [{ day, value }]
    }),
  }))
  const hasChart = entries.length > 1

  const hints: Partial<Record<MeasurementKey, string>> = {}
  for (const key of keys) {
    const earlier = entries.find((e) => editing && e.day < editing.day && e.values[key] !== undefined)
    if (earlier) hints[key] = formatNumber(earlier.values[key]!)
  }

  return (
    <Page title={label} back={{ label: 'Profile', onPress: goBack }}>
      {entries.length > 0 && (
        // Its own stagger: the content mounts after the data loads, i.e. after the page's stagger already ran.
        <motion.div variants={stagger(0.06)} initial="hidden" animate="show" className="flex flex-col gap-5">
          <motion.section variants={fadeUp} className="rounded-3xl bg-surface p-5">
            <div className="flex gap-4">
              {series.map((s) => (
                <Latest key={s.side ?? ''} series={s} unit={unit} showLine={hasChart} />
              ))}
            </div>
            {target !== undefined && (
              <p className="mt-3 flex items-center gap-2 text-sm text-muted">
                {hasChart && <LineSample kind="Target" />}
                Target
                <span className="font-semibold text-foreground tabular-nums">
                  {formatNumber(target)} {unit}
                </span>
              </p>
            )}
            {hasChart && (
              <div className="mt-5">
                <MeasurementChart label={label} unit={unit} series={series} target={target} />
              </div>
            )}
          </motion.section>

          <motion.section variants={fadeUp} className="flex flex-col gap-3">
            <h2 className="text-xs font-semibold tracking-wider text-muted uppercase">Entries · {entries.length}</h2>
            <ul className="divide-y divide-white/10 rounded-3xl bg-surface px-4">
              <AnimatePresence initial={false}>
                {entries.slice(0, warm ? undefined : FIRST_PAINT_ROWS).map((entry) => (
                  // Rows added after the warm-up just appear; only a deleted one animates.
                  <motion.li
                    key={entry.id}
                    initial={false}
                    exit={{ opacity: 0, height: 0 }}
                    transition={spring.smooth}
                    className="overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(entry)
                        setSheetOpen(true)
                      }}
                      className="flex w-full items-baseline gap-2 py-3.5 text-left transition-transform duration-150 active:scale-[0.98]"
                    >
                      <span className="min-w-0 flex-1 truncate">{formatDay(entry.day)}</span>
                      {series.map(({ side }, i) => (
                        <EntryValue key={keys[i]} side={side} value={entry.values[keys[i]]} />
                      ))}
                      <span className="w-6 text-sm text-muted">{unit}</span>
                    </button>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          </motion.section>
        </motion.div>
      )}

      <MeasurementEntrySheet
        isOpen={sheetOpen}
        onOpenChange={setSheetOpen}
        measurement={measurement}
        entry={editing}
        hints={hints}
      />
    </Page>
  )
}

/** The newest value of a series; "–" for a side that was never measured. */
function Latest({ series: { side, points }, unit, showLine }: { series: ChartSeries; unit: string; showLine: boolean }) {
  const latest = points.at(-1)
  return (
    <div className="min-w-0 flex-1">
      {side && (
        <p className="mb-1 flex items-center gap-2 text-sm font-medium text-muted">
          {side}
          {showLine && latest && <LineSample kind={side} />}
        </p>
      )}
      <p className={`font-bold tracking-tight tabular-nums ${side ? 'text-4xl' : 'text-5xl'}`}>
        {latest ? formatNumber(latest.value) : <span className="text-muted">–</span>}
        {latest && (
          <span className={`ml-1.5 font-medium tracking-normal text-muted ${side ? 'text-base' : 'text-xl'}`}>{unit}</span>
        )}
      </p>
      {latest && <p className="mt-2 text-sm text-muted">{formatDaysAgo(startOfDay(latest.day))}</p>}
    </div>
  )
}

function EntryValue({ side, value }: { side?: 'Left' | 'Right'; value?: number }) {
  return (
    <span className="min-w-17 text-right font-semibold tabular-nums">
      {side && (
        <span className="mr-1.5 text-sm font-medium text-muted">
          <span aria-hidden>{side[0]}</span>
          <span className="sr-only">{side}</span>
        </span>
      )}
      {value === undefined ? <span className="text-muted">–</span> : formatNumber(value)}
    </span>
  )
}

/** The target an open goal has for this measurement; with several, the one with the nearest deadline. */
function targetOf(goals: Goal[], measurement: Measurement): number | undefined {
  const today = dayOf()
  const open = goals.filter((g) => g.closedAt === undefined && g.endDay >= today)
  for (const goal of open.sort((a, b) => a.endDay.localeCompare(b.endDay))) {
    for (const t of goal.targets) {
      if (t.kind === 'measurement' && t.measurement === measurement) return t.target
    }
  }
  return undefined
}

import { Gear, Person } from '@gravity-ui/icons'
import { useLiveQuery } from 'dexie-react-hooks'
import { AnimatePresence, motion } from 'motion/react'
import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { EmptyState } from '../components/EmptyState'
import { MeasurementSheet } from '../components/MeasurementSheet'
import { Page } from '../components/Page'
import { RoundCapsuleButton } from '../components/PageHeader'
import { getLatestValues, type LatestValue } from '../db/measurements'
import { PAIRED_MEASUREMENTS, SINGLE_MEASUREMENTS } from '../db/types'
import { startOfDay } from '../lib/day'
import { formatChange, formatDaysAgo, formatNumber } from '../lib/format'
import { MEASUREMENT_INFO, type Measurement } from '../lib/measurementInfo'
import { fadeUp, spring, stagger } from '../lib/motion'
import { useAddRequest } from '../lib/useAddRequest'
import { isNewMeasurement } from '../navigation'

/** Body weight has its own card above the list. */
const LISTED_SINGLES = SINGLE_MEASUREMENTS.filter((m) => m !== 'bodyWeight')

/** Profile tab: the latest body measurements (tap one for its chart and entries), and the way to Settings. */
export function ProfilePage() {
  const navigate = useNavigate()
  const latest = useLiveQuery(() => getLatestValues())
  const [sheetOpen, setSheetOpen] = useState(false)
  useAddRequest(isNewMeasurement, () => setSheetOpen(true))

  const open = (m: Measurement) => navigate(`/profile/measurements/${m}`)

  const singles = LISTED_SINGLES.flatMap((m) => {
    const value = latest?.[m]
    return value ? [{ m, value }] : []
  })
  const pairs = PAIRED_MEASUREMENTS.flatMap((m) => {
    const left = latest?.[`${m}Left`]
    const right = latest?.[`${m}Right`]
    return left || right ? [{ m, left, right }] : []
  })
  const hasList = singles.length + pairs.length > 0

  return (
    <Page
      title="Profile"
      action={
        <RoundCapsuleButton label="Settings" onPress={() => navigate('/profile/settings')}>
          <Gear aria-hidden className="size-6" />
        </RoundCapsuleButton>
      }
    >
      {latest && !latest.bodyWeight && !hasList && (
        <EmptyState
          Icon={Person}
          title="No measurements yet"
          description="Tap + to add your weight or any body measurement."
        />
      )}

      {latest && (latest.bodyWeight || hasList) && (
        // Its own stagger: the content mounts after the data loads, i.e. after the page's stagger already ran.
        <motion.div variants={stagger(0.06)} initial="hidden" animate="show" className="flex flex-col gap-4">
          {latest.bodyWeight && <BodyWeightCard latest={latest.bodyWeight} onOpen={() => open('bodyWeight')} />}
          {hasList && (
            <motion.ul variants={fadeUp} className="divide-y divide-white/10 rounded-3xl bg-surface px-4">
              <AnimatePresence initial={false}>
                {singles.map(({ m, value }) => (
                  <MeasurementRow
                    key={m}
                    label={MEASUREMENT_INFO[m].label}
                    day={value.day}
                    unit={MEASUREMENT_INFO[m].unit}
                    onOpen={() => open(m)}
                  >
                    <ValueColumn latest={value} />
                  </MeasurementRow>
                ))}
                {pairs.map(({ m, left, right }) => {
                  // Both sides measured on the same day (or only one ever measured): the day is
                  // said once, under the name. Otherwise each side says its own.
                  const sameDay = !left || !right || left.day === right.day
                  return (
                    <MeasurementRow
                      key={m}
                      label={MEASUREMENT_INFO[m].label}
                      day={sameDay ? (left ?? right)!.day : undefined}
                      unit={MEASUREMENT_INFO[m].unit}
                      onOpen={() => open(m)}
                    >
                      <ValueColumn side="L" latest={left} showDay={!sameDay} />
                      <ValueColumn side="R" latest={right} showDay={!sameDay} />
                    </MeasurementRow>
                  )
                })}
              </AnimatePresence>
            </motion.ul>
          )}
        </motion.div>
      )}

      <MeasurementSheet isOpen={sheetOpen} onOpenChange={setSheetOpen} />
    </Page>
  )
}

function BodyWeightCard({ latest, onOpen }: { latest: LatestValue; onOpen: () => void }) {
  const { label, unit } = MEASUREMENT_INFO.bodyWeight
  return (
    <motion.div variants={fadeUp}>
      <button
        type="button"
        onClick={onOpen}
        className="w-full rounded-3xl bg-surface p-5 text-left transition-transform duration-150 active:scale-[0.98]"
      >
        <div className="text-sm font-medium text-muted">{label}</div>
        <div className="mt-1 flex items-baseline justify-between gap-3">
          <div className="text-5xl font-bold tracking-tight tabular-nums">
            <Rolling text={formatNumber(latest.value)} />
            <span className="ml-1.5 text-xl font-medium tracking-normal text-muted">{unit}</span>
          </div>
          <Change latest={latest} className="text-xl" />
        </div>
        <div className="mt-2 text-sm text-muted">{daysAgo(latest)}</div>
      </button>
    </motion.div>
  )
}

/** Name (and day) on the left, one or two value columns and the unit on the right. */
function MeasurementRow({
  label,
  day,
  unit,
  onOpen,
  children,
}: {
  label: string
  day?: string
  unit: string
  onOpen: () => void
  children: ReactNode
}) {
  return (
    <motion.li
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0 }}
      transition={spring.smooth}
      className="overflow-hidden"
    >
      <button
        type="button"
        onClick={onOpen}
        className="flex w-full gap-2 py-3.5 text-left transition-transform duration-150 active:scale-[0.98]"
      >
        <div className="min-w-0 flex-1">
          <div className="truncate font-medium">{label}</div>
          {day && <div className="mt-0.5 text-sm text-muted">{formatDaysAgo(startOfDay(day))}</div>}
        </div>
        {children}
        {/* Fixed width, so the numbers line up whatever the unit is. */}
        <span className="w-6 text-sm leading-6 text-muted">{unit}</span>
      </button>
    </motion.li>
  )
}

/** A value with its change below; "–" for the side of a paired measurement that was never measured. */
function ValueColumn({ side, latest, showDay = false }: { side?: 'L' | 'R'; latest?: LatestValue; showDay?: boolean }) {
  return (
    <div className="min-w-17 text-right tabular-nums">
      <div className="font-semibold">
        {side && (
          <span className="mr-1.5 text-sm font-medium text-muted">
            <span aria-hidden>{side}</span>
            <span className="sr-only">{side === 'L' ? 'Left' : 'Right'}</span>
          </span>
        )}
        {latest ? <Rolling text={formatNumber(latest.value)} /> : <span className="text-muted">–</span>}
      </div>
      {latest && <Change latest={latest} className="mt-0.5 block text-sm" />}
      {latest && showDay && <div className="mt-0.5 text-xs text-muted">{daysAgo(latest)}</div>}
    </div>
  )
}

/**
 * Change since the previous value, e.g. "−0.6"; nothing for a first value. Always a neutral
 * colour: whether a change is good depends on the goal.
 */
function Change({ latest, className }: { latest: LatestValue; className: string }) {
  if (latest.previous === undefined) return null
  return <span className={`tabular-nums ${className}`}>{formatChange(latest.value - latest.previous)}</span>
}

/** Text that slides to its new value when it changes. */
function Rolling({ text }: { text: string }) {
  return (
    <AnimatePresence mode="popLayout" initial={false}>
      <motion.span
        key={text}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -12 }}
        transition={spring.snappy}
        className="inline-block"
      >
        {text}
      </motion.span>
    </AnimatePresence>
  )
}

const daysAgo = (v: LatestValue) => formatDaysAgo(startOfDay(v.day))

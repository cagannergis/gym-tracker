import { Calendar } from '@gravity-ui/icons'
import { Button, Drawer, Input } from '@heroui/react'
import { useLiveQuery } from 'dexie-react-hooks'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useId, useState, type ReactNode } from 'react'
import { db } from '../db/db'
import { getLatestValues, saveMeasurements, updateMeasurements } from '../db/measurements'
import { MEASUREMENT_KEYS, PAIRED_MEASUREMENTS } from '../db/types'
import type { Day, MeasurementKey, MeasurementValues, PairedMeasurement, SingleMeasurement } from '../db/types'
import { dayOf, isDay } from '../lib/day'
import { formatDay, formatNumber } from '../lib/format'
import { MEASUREMENT_INFO } from '../lib/measurementInfo'
import { spring } from '../lib/motion'

const TORSO = ['neck', 'shoulders', 'chest', 'waist', 'hips'] as const

interface Props {
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
}

/**
 * Bottom sheet (HeroUI Drawer) for entering what was measured on a day. Every field is
 * optional; on a day that already has an entry, it edits that entry.
 */
export function MeasurementSheet({ isOpen, onOpenChange }: Props) {
  return (
    <Drawer.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Drawer.Content placement="bottom">
        <Drawer.Dialog className="max-h-[90dvh]">
          {/* Mounted only while open, so the form state starts fresh every time. */}
          <MeasurementForm onDone={() => onOpenChange(false)} />
        </Drawer.Dialog>
      </Drawer.Content>
    </Drawer.Backdrop>
  )
}

/** What was typed, per field. A field that isn't here is untouched and shows the day's own value. */
type Edits = Partial<Record<MeasurementKey, string>>

function MeasurementForm({ onDone }: { onDone: () => void }) {
  const [day, setDay] = useState<Day>(() => dayOf())
  const [edits, setEdits] = useState<Edits>({})
  const loaded = useLiveQuery(async () => {
    const [entry, earlier] = await Promise.all([
      db.measurements.where('day').equals(day).first(),
      getLatestValues(day),
    ])
    return { day, entry, earlier }
  }, [day])
  // Right after the date changes, `loaded` is still the previous day's for a moment.
  const entry = loaded?.entry
  const ready = loaded?.day === day

  const textOf = (key: MeasurementKey) => edits[key] ?? String(entry?.values[key] ?? '')

  function changeDay(next: string) {
    // The calendar's "Clear" button gives an empty string; the calendar itself blocks future days.
    if (!isDay(next) || next > dayOf()) return
    setDay(next)
    // Typed values move along to the new day. A field that was emptied doesn't: that
    // would remove a value of the new day that was never on screen.
    setEdits((prev) => Object.fromEntries(Object.entries(prev).filter(([, text]) => text !== '')))
  }

  const values: MeasurementValues = {}
  let allValid = true
  for (const key of MEASUREMENT_KEYS) {
    const text = textOf(key)
    if (text === '') continue
    const value = parse(text)
    if (problemOf(key, value) === null) values[key] = value
    else allValid = false
  }
  const canSave = ready && allValid && Object.keys(values).length > 0

  async function save() {
    // The form shows the whole day, so for an existing entry a field left empty means "remove it".
    if (entry) await updateMeasurements(entry.id!, values)
    else await saveMeasurements(day, values)
    onDone()
  }

  const field = (key: MeasurementKey, label: string) => {
    const earlier = loaded?.earlier[key]
    return (
      <MeasurementField
        measurementKey={key}
        label={label}
        text={textOf(key)}
        hint={earlier ? formatNumber(earlier.value) : '–'}
        onChange={(text) => setEdits((prev) => ({ ...prev, [key]: text }))}
      />
    )
  }

  const singleRow = (m: SingleMeasurement, showUnit = false) => {
    const { label, unit } = MEASUREMENT_INFO[m]
    return (
      <Row key={m} label={label} unit={showUnit ? unit : undefined}>
        <div className="col-start-3">{field(m, `${label} in ${unit}`)}</div>
      </Row>
    )
  }

  return (
    <>
      <Drawer.Handle />
      <Drawer.Header>
        <Drawer.Heading>New measurement</Drawer.Heading>
      </Drawer.Header>

      <Drawer.Body className="flex flex-col gap-6 text-foreground">
        <DayField day={day} onChange={changeDay} />

        <Group title="Body">
          {singleRow('bodyWeight', true)}
          {singleRow('bodyFat', true)}
        </Group>

        <Group title="Torso" unit="cm">
          {TORSO.map((m) => singleRow(m))}
        </Group>

        <Group title="Arms & legs" unit="cm" columns={['Left', 'Right']}>
          {PAIRED_MEASUREMENTS.map((m) => {
            const { label, unit } = MEASUREMENT_INFO[m]
            return (
              <Row key={m} label={label}>
                {field(`${m}Left`, `Left ${label.toLowerCase()} in ${unit}`)}
                {field(`${m}Right`, `Right ${label.toLowerCase()} in ${unit}`)}
              </Row>
            )
          })}
        </Group>
      </Drawer.Body>

      <Drawer.Footer>
        <Button slot="close" variant="secondary">
          Cancel
        </Button>
        <Button onPress={save} isDisabled={!canSave}>
          Save
        </Button>
      </Drawer.Footer>
    </>
  )
}

/** "82,4" or "82.4" → 82.4 (a Turkish keyboard's decimal key is a comma). A lone "," is NaN. */
const parse = (text: string) => Number(text.replace(',', '.'))

/** Limits are the same for both sides of a paired measurement. */
const infoOf = (key: MeasurementKey) =>
  MEASUREMENT_INFO[key.replace(/(Left|Right)$/, '') as SingleMeasurement | PairedMeasurement]

function problemOf(key: MeasurementKey, value: number): 'low' | 'high' | null {
  const { min, max } = infoOf(key)
  if (value > max) return 'high'
  return value >= min ? null : 'low' // NaN is 'low' too: not a number yet
}

/** Columns shared by every row, so the fields line up: name | left | right (single values sit on the right). */
const COLUMNS = 'grid grid-cols-[1fr_5rem_5rem] gap-x-2'

function Group({
  title,
  unit,
  columns,
  children,
}: {
  title: string
  unit?: string
  columns?: [string, string]
  children: ReactNode
}) {
  return (
    <section className="flex flex-col gap-2">
      <div className={`${COLUMNS} items-baseline`}>
        <h3 className="text-sm font-semibold">
          {title}
          {unit && <span className="font-normal text-muted"> · {unit}</span>}
        </h3>
        {columns?.map((c) => (
          <span key={c} aria-hidden className="text-center text-xs font-semibold text-muted">
            {c}
          </span>
        ))}
      </div>
      {children}
    </section>
  )
}

function Row({ label, unit, children }: { label: string; unit?: string; children: ReactNode }) {
  return (
    <div className={COLUMNS}>
      <span aria-hidden className="flex h-10 items-center gap-1.5">
        {label}
        {unit && <span className="text-sm text-muted">{unit}</span>}
      </span>
      {children}
    </div>
  )
}

/** Digits with at most one decimal, after a comma or a dot. Other keystrokes are ignored. */
const TYPABLE = /^\d{0,3}([.,]\d?)?$/
/** A value that is too low may just be half typed ("8" of "82"), so wait this long before saying so. */
const TYPING_PAUSE_MS = 900

function MeasurementField({
  measurementKey,
  label,
  text,
  hint,
  onChange,
}: {
  measurementKey: MeasurementKey
  label: string
  text: string
  /** The latest value before this day, shown while the field is empty. */
  hint: string
  onChange: (text: string) => void
}) {
  const errorId = useId()
  const [pausedOn, setPausedOn] = useState(text)
  useEffect(() => {
    const timer = setTimeout(() => setPausedOn(text), TYPING_PAUSE_MS)
    return () => clearTimeout(timer)
  }, [text])

  const problem = text === '' ? null : problemOf(measurementKey, parse(text))
  const showError = problem === 'high' || (problem === 'low' && pausedOn === text)
  const { min, max, unit } = infoOf(measurementKey)

  return (
    <div>
      <Input
        aria-label={label}
        aria-invalid={showError || undefined}
        aria-describedby={showError ? errorId : undefined}
        value={text}
        onChange={(e) => TYPABLE.test(e.target.value) && onChange(e.target.value)}
        inputMode="decimal"
        autoComplete="off"
        placeholder={hint}
        className="h-10 w-full min-w-0 px-2 text-center tabular-nums aria-invalid:border-danger-soft-foreground"
      />
      <AnimatePresence initial={false}>
        {showError && (
          <motion.p
            id={errorId}
            role="status"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={spring.snappy}
            className="overflow-hidden text-center text-xs whitespace-nowrap text-danger-soft-foreground"
          >
            <span className="block pt-1">
              {min}–{max} {unit}
            </span>
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  )
}

/**
 * The date, shown in words. An invisible native date input lies on top, so a tap anywhere
 * opens the phone's own calendar (its desktop calendar icon is stretched over the whole field).
 */
function DayField({ day, onChange }: { day: Day; onChange: (day: string) => void }) {
  return (
    <div className="relative flex h-12 shrink-0 items-center gap-3 rounded-field border border-(--field-border) bg-field px-4 focus-within:border-accent">
      <Calendar aria-hidden className="size-5 text-muted" />
      <span className="font-medium">{formatDay(day)}</span>
      <input
        type="date"
        aria-label="Date"
        value={day}
        max={dayOf()}
        onChange={(e) => onChange(e.target.value)}
        className="absolute inset-0 size-full cursor-pointer opacity-0 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:size-full"
      />
    </div>
  )
}

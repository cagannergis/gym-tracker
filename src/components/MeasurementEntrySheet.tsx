import { Button, Drawer } from '@heroui/react'
import { useState } from 'react'
import { replaceMeasurements } from '../db/measurements'
import type { MeasurementEntry, MeasurementKey, MeasurementValues } from '../db/types'
import { formatDay } from '../lib/format'
import { isPaired, keysOf, MEASUREMENT_INFO, parseValue, problemOf, type Measurement } from '../lib/measurementInfo'
import { ConfirmDeleteButton } from './ConfirmDeleteButton'
import { MeasurementField } from './MeasurementField'

interface FormProps {
  measurement: Measurement
  entry: MeasurementEntry
  /** Placeholder of an empty field: the latest value before this day, as in the entry sheet. */
  hints: Partial<Record<MeasurementKey, string>>
}

interface Props extends Omit<FormProps, 'entry'> {
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  /** The day to edit (still set while the sheet slides out). */
  entry?: MeasurementEntry
}

/**
 * Bottom sheet for one measurement on one day: change or delete its value(s). Anything else
 * measured that day stays as it is. The day itself can't be changed.
 */
export function MeasurementEntrySheet({ isOpen, onOpenChange, entry, ...form }: Props) {
  return (
    <Drawer.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Drawer.Content placement="bottom">
        <Drawer.Dialog className="max-h-[90dvh]">
          {/* Mounted only while open, so the form state starts fresh every time. */}
          {entry && <EntryForm {...form} entry={entry} onDone={() => onOpenChange(false)} />}
        </Drawer.Dialog>
      </Drawer.Content>
    </Drawer.Backdrop>
  )
}

function EntryForm({ measurement, entry, hints, onDone }: FormProps & { onDone: () => void }) {
  const { label, unit } = MEASUREMENT_INFO[measurement]
  const keys = keysOf(measurement)
  const [texts, setTexts] = useState(() => keys.map((key) => String(entry.values[key] ?? '')))

  const values: MeasurementValues = {}
  let allValid = true
  keys.forEach((key, i) => {
    if (texts[i] === '') return
    const value = parseValue(texts[i])
    if (problemOf(key, value) === null) values[key] = value
    else allValid = false
  })
  // Emptying one side removes that side; to remove everything there's Delete.
  const canSave = allValid && Object.keys(values).length > 0

  async function save() {
    await replaceMeasurements(entry.id!, keys, values)
    onDone()
  }

  async function remove() {
    await replaceMeasurements(entry.id!, keys, {})
    onDone()
  }

  return (
    <>
      <Drawer.Handle />
      <Drawer.Header>
        <Drawer.Heading>{label}</Drawer.Heading>
        <p className="text-sm text-muted">{formatDay(entry.day)}</p>
      </Drawer.Header>

      <Drawer.Body className="flex gap-3 text-foreground">
        {keys.map((key, i) => {
          const side = isPaired(measurement) ? (['Left', 'Right'] as const)[i] : undefined
          return (
            <div key={key} className="min-w-0 flex-1">
              <div aria-hidden className="mb-1.5 text-center text-sm text-muted">
                {side ? `${side} · ${unit}` : unit}
              </div>
              <MeasurementField
                measurementKey={key}
                label={side ? `${side} ${label.toLowerCase()} in ${unit}` : `${label} in ${unit}`}
                text={texts[i]}
                hint={hints[key] ?? '–'}
                onChange={(text) => setTexts((prev) => prev.map((t, j) => (j === i ? text : t)))}
              />
            </div>
          )
        })}
      </Drawer.Body>

      <Drawer.Footer className="flex-wrap">
        <ConfirmDeleteButton onConfirm={remove} className="mr-auto" />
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

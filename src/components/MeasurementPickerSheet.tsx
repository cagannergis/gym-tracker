import { Button, Drawer } from '@heroui/react'
import { PAIRED_MEASUREMENTS, SINGLE_MEASUREMENTS } from '../db/types'
import { formatNumber } from '../lib/format'
import type { LatestValues } from '../lib/goalDraft'
import { keysOf, MEASUREMENT_INFO, type Measurement } from '../lib/measurementInfo'

const ALL = [...SINGLE_MEASUREMENTS, ...PAIRED_MEASUREMENTS]

interface Props {
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  latest: LatestValues
  /** Measurements the goal already has a target for. */
  added: ReadonlySet<string>
  onPick: (measurement: Measurement) => void
}

/** Bottom sheet for choosing what a measurement target is about. A tap picks it and closes the sheet. */
export function MeasurementPickerSheet({ isOpen, onOpenChange, latest, added, onPick }: Props) {
  function lastValue(m: Measurement): string {
    if (added.has(m)) return 'Already in this goal'
    const values = keysOf(m).map((key) => latest[key]?.value)
    if (values.every((v) => v === undefined)) return 'Not measured yet'
    return `${values.map((v) => (v === undefined ? '–' : formatNumber(v))).join(' / ')} ${MEASUREMENT_INFO[m].unit}`
  }

  return (
    <Drawer.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Drawer.Content placement="bottom">
        <Drawer.Dialog className="max-h-[85dvh]">
          <Drawer.Handle />
          <Drawer.Header>
            <Drawer.Heading>Choose a measurement</Drawer.Heading>
          </Drawer.Header>
          <Drawer.Body className="text-foreground">
            <ul>
              {ALL.map((m) => (
                <li key={m}>
                  <button
                    type="button"
                    disabled={added.has(m)}
                    onClick={() => {
                      onPick(m)
                      onOpenChange(false)
                    }}
                    className="-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-2xl px-2 py-3 text-left transition-[transform,background-color] duration-150 active:scale-[0.98] active:bg-surface-tertiary disabled:text-muted disabled:active:scale-100 disabled:active:bg-transparent"
                  >
                    <span className="flex-1 font-medium">{MEASUREMENT_INFO[m].label}</span>
                    <span className="text-sm text-muted tabular-nums">{lastValue(m)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </Drawer.Body>
          <Drawer.Footer>
            <Button slot="close" variant="secondary">
              Cancel
            </Button>
          </Drawer.Footer>
        </Drawer.Dialog>
      </Drawer.Content>
    </Drawer.Backdrop>
  )
}

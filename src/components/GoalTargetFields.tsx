import { AnimatePresence, motion } from 'motion/react'
import type { ReactNode } from 'react'
import type { Day } from '../db/types'
import { MAX_REPS, MAX_WEIGHT_KG } from '../db/workouts'
import { formatNumber, formatSetResult } from '../lib/format'
import {
  liftStart,
  targetProblem,
  type LiftDraft,
  type MeasurementDraft,
  type TargetDraft,
  type WorkoutsDraft,
} from '../lib/goalDraft'
import { workoutsPerWeek } from '../lib/goalProgress'
import { MEASUREMENT_INFO } from '../lib/measurementInfo'
import { spring } from '../lib/motion'
import { ConfirmDeleteButton } from './ConfirmDeleteButton'
import { NumberCell } from './SetList'

interface Props {
  draft: TargetDraft
  /** The goal's period, for the weekly pace of a workouts target. */
  startDay: Day
  endDay: Day
  /** Also point out what is still missing (after a tap on Save). */
  showMissing: boolean
  onChange: (draft: TargetDraft) => void
  onRemove: () => void
}

/** One target in the goal form: what it's about, where it starts and the value to reach. */
export function GoalTargetFields({ draft, startDay, endDay, showMissing, onChange, onRemove }: Props) {
  const problem = targetProblem(draft)
  const shown = problem && (!problem.incomplete || showMissing) ? problem.text : null

  return (
    <div className="rounded-3xl bg-surface p-4">
      <div className="mb-3 flex items-center gap-3">
        <h3 className="min-w-0 flex-1 truncate font-medium">{titleOf(draft)}</h3>
        <ConfirmDeleteButton label="Remove" iconWhenArmed size="sm" onConfirm={onRemove} className="w-24" />
      </div>

      {draft.kind === 'measurement' && <MeasurementFields draft={draft} onChange={onChange} />}
      {draft.kind === 'lift' && <LiftFields draft={draft} onChange={onChange} />}
      {draft.kind === 'workouts' && (
        <WorkoutsFields draft={draft} startDay={startDay} endDay={endDay} onChange={onChange} />
      )}

      <AnimatePresence initial={false}>
        {shown && (
          <motion.p
            role="status"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={spring.snappy}
            className="overflow-hidden text-sm text-danger-soft-foreground"
          >
            <span className="block pt-3">{shown}</span>
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  )
}

function titleOf(draft: TargetDraft): string {
  if (draft.kind === 'measurement') return MEASUREMENT_INFO[draft.measurement].label
  return draft.kind === 'lift' ? draft.exerciseName : 'Workouts'
}

/** Label on the left, fields and unit on the right. */
function Row({ label, unit, children }: { label: string; unit?: string; children: ReactNode }) {
  return (
    <div className="flex min-h-10 items-center gap-2">
      <span className="flex-1 text-muted">{label}</span>
      {children}
      {unit && <span className="w-6 text-sm text-muted">{unit}</span>}
    </div>
  )
}

function MeasurementFields({ draft, onChange }: { draft: MeasurementDraft; onChange: Props['onChange'] }) {
  const { label, unit, max } = MEASUREMENT_INFO[draft.measurement]
  const sides = draft.start.length === 2 ? (['Left', 'Right'] as const) : null
  const asks = draft.askStart.includes(true)

  return (
    <div className="flex flex-col gap-2">
      <Row label={asks ? 'Now' : 'Start'} unit={unit}>
        {draft.start.map((value, i) => (
          <span key={i} className="flex items-center gap-1.5 tabular-nums">
            {sides && (
              <span className="ml-1 text-sm text-muted">
                <span aria-hidden>{sides[i][0]}</span>
                <span className="sr-only">{sides[i]}</span>
              </span>
            )}
            {draft.askStart[i] ? (
              <NumberCell
                label={`Current ${sides ? `${sides[i].toLowerCase()} ` : ''}${label.toLowerCase()} in ${unit}`}
                value={value}
                decimals={1}
                max={max}
                className={sides ? 'w-16' : 'w-20'}
                onChange={(v) => onChange({ ...draft, start: draft.start.map((s, side) => (side === i ? v : s)) })}
              />
            ) : (
              <span className="font-semibold">{formatNumber(value!)}</span>
            )}
          </span>
        ))}
      </Row>
      <Row label={sides ? 'Target, both sides' : 'Target'} unit={unit}>
        <NumberCell
          label={`Target ${label.toLowerCase()} in ${unit}`}
          value={draft.target}
          decimals={1}
          max={max}
          onChange={(target) => onChange({ ...draft, target })}
        />
      </Row>
      {asks && <p className="text-sm text-muted">Not measured yet, so this is saved to your profile too.</p>}
    </div>
  )
}

function LiftFields({ draft, onChange }: { draft: LiftDraft; onChange: Props['onChange'] }) {
  const start = liftStart(draft)
  return (
    <div className="flex flex-col gap-2">
      <Row label={draft.saved ? 'Start' : 'Best so far'}>
        <span className="font-semibold tabular-nums">{start ? formatSetResult(start) : 'Not done yet'}</span>
      </Row>
      <Row label="Target">
        <NumberCell
          label={`Target weight for ${draft.exerciseName} in kg`}
          value={draft.weightKg}
          decimals
          max={MAX_WEIGHT_KG}
          placeholder="kg"
          onChange={(weightKg) => onChange({ ...draft, weightKg })}
        />
        <span aria-hidden className="text-muted">
          ×
        </span>
        <NumberCell
          label={`Target reps for ${draft.exerciseName}`}
          value={draft.reps}
          max={MAX_REPS}
          placeholder="reps"
          onChange={(reps) => onChange({ ...draft, reps })}
        />
      </Row>
    </div>
  )
}

interface WorkoutsFieldsProps {
  draft: WorkoutsDraft
  startDay: Day
  endDay: Day
  onChange: Props['onChange']
}

function WorkoutsFields({ draft, startDay, endDay, onChange }: WorkoutsFieldsProps) {
  return (
    <div className="flex flex-col gap-2">
      <Row label="Total by the deadline">
        <NumberCell
          label="Total number of workouts"
          value={draft.target}
          max={999}
          onChange={(target) => onChange({ ...draft, target })}
        />
      </Row>
      {draft.target !== null && draft.target > 0 && (
        <p className="text-sm text-muted tabular-nums">
          {formatNumber(workoutsPerWeek(draft.target, startDay, endDay))} per week
        </p>
      )}
    </div>
  )
}

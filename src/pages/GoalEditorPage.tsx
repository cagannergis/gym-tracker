import { Calendar, Check, Plus, TargetDart } from '@gravity-ui/icons'
import { Button, FieldError, Input, Label, TextField } from '@heroui/react'
import { useLiveQuery } from 'dexie-react-hooks'
import { AnimatePresence, motion, type Variants } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router'
import { ChipPicker } from '../components/ChipPicker'
import { ConfirmDeleteButton } from '../components/ConfirmDeleteButton'
import { DiscardChangesDialog } from '../components/DiscardChangesDialog'
import { EmptyState } from '../components/EmptyState'
import { ExercisePickerSheet } from '../components/ExercisePickerSheet'
import { GoalTargetFields } from '../components/GoalTargetFields'
import { MeasurementPickerSheet } from '../components/MeasurementPickerSheet'
import { PageHeader } from '../components/PageHeader'
import { db } from '../db/db'
import { createGoal, deleteGoal, loadGoalData, startNewPeriod, updateGoal } from '../db/goals'
import { getLatestValues, saveMeasurements } from '../db/measurements'
import type { Day, Exercise, Goal, Lift } from '../db/types'
import { addDays, addMonths, dayOf, isDay } from '../lib/day'
import { formatDay } from '../lib/format'
import {
  carryOver,
  editTarget,
  isChanged,
  newLift,
  newMeasurement,
  newWorkouts,
  targetProblem,
  toTarget,
  typedMeasurements,
  type LatestValues,
  type TargetDraft,
} from '../lib/goalDraft'
import { groupTargets } from '../lib/goalGroups'
import { goalProgress } from '../lib/goalProgress'
import { fadeUp, spring, stagger } from '../lib/motion'
import { useDiscardGuard } from '../lib/useDiscardGuard'
import { useGoBack } from '../lib/useGoBack'
import { endedGoalOf, KEEP_VIEW } from '../navigation'
import { GoalResultPage } from './GoalResultPage'

/**
 * /goals/new → create a goal, /goals/:id → edit one. Like the workout editor, edits live in a
 * local draft and are written on Save; leaving with unsaved changes asks first.
 *
 * "Start new period" opens /goals/new filled in from the goal that ended (see newPeriodOf).
 * A closed goal can't be edited: its result is shown instead.
 */
export function GoalEditorPage() {
  const { goalId } = useParams()
  const isNew = goalId === 'new'
  const id = Number(goalId)
  // Read once: the router state is replaced by the first save.
  const { state } = useLocation()
  const [endedId] = useState(() => endedGoalOf(state))

  // undefined = still loading; goal null = new or not found.
  const data = useLiveQuery(async () => {
    const [goal, latest] = await Promise.all([
      isNew || !Number.isInteger(id) ? undefined : db.goals.get(id),
      getLatestValues(),
    ])
    const previous = isNew && endedId !== undefined ? await loadPrevious(endedId, latest) : undefined
    return { goal: goal ?? null, latest, previous }
  }, [isNew, id, endedId])

  // Keep the first loaded version: later database changes must not reset the form.
  const [initial, setInitial] = useState<Goal | undefined>(undefined)
  if (!initial && data?.goal) setInitial(data.goal)

  if (!data) return null // loading: IndexedDB answers within a frame or two
  if (isNew) return <GoalEditor latest={data.latest} previous={data.previous} />
  if (initial?.closedAt !== undefined) return <GoalResultPage goal={initial} />
  if (initial) return <GoalEditor goal={initial} latest={data.latest} />
  return <NotFound />
}

/** What a new period takes over from the goal that ended. */
interface Previous {
  id: number
  name: string
  /** Its unfinished targets. */
  targets: TargetDraft[]
}

async function loadPrevious(id: number, latest: LatestValues): Promise<Previous | undefined> {
  const goal = await db.goals.get(id)
  if (!goal || goal.closedAt !== undefined) return undefined
  const progress = goalProgress(goal, await loadGoalData(goal.startDay))
  const unfinished = goal.targets.filter((_, i) => progress.targets[i].reachedAt === undefined)
  const targets = await Promise.all(
    unfinished.map(async (t) => carryOver(t, latest, t.kind === 'lift' ? await loadLifts(t.exerciseId) : [])),
  )
  return { id, name: goal.name, targets }
}

/** Every set ever done of an exercise, without warm-ups. */
async function loadLifts(exerciseId: number): Promise<Lift[]> {
  const logs = await db.setLogs.where('exerciseId').equals(exerciseId).toArray()
  return logs
    .filter((l) => !l.warmup && l.durationSec === undefined)
    .map(({ weightKg, reps }) => ({ weightKg, reps }))
}

const PERIODS = ['1', '3', '6'] as const
const DEFAULT_MONTHS = 3

/** Enter/exit for target cards; `layout` makes the others glide into place. */
const rowVariants: Variants = {
  enter: { opacity: 0, scale: 0.96 },
  shown: { opacity: 1, scale: 1, transition: spring.smooth },
  leave: { opacity: 0, scale: 0.96, transition: { duration: 0.15 } },
}

function GoalEditor({ goal, latest, previous }: { goal?: Goal; latest: LatestValues; previous?: Previous }) {
  const navigate = useNavigate()
  const location = useLocation()
  const goBack = useGoBack('/goals')

  // What's in the database right now (undefined = a new goal that was never saved).
  const [saved, setSaved] = useState(goal)
  const [today] = useState(() => dayOf())
  // A new goal's period starts on the day it's created.
  const startDay = saved?.startDay ?? today

  // What a new period was filled in with, to tell the user's own changes from it.
  const [carried] = useState(previous)

  const [name, setName] = useState(goal?.name ?? carried?.name ?? '')
  const [endDay, setEndDay] = useState<Day>(goal?.endDay ?? addMonths(today, DEFAULT_MONTHS))
  const [targets, setTargets] = useState<TargetDraft[]>(
    () => goal?.targets.map((t) => editTarget(t)) ?? carried?.targets ?? [],
  )
  const [sheet, setSheet] = useState<'measurement' | 'lift' | null>(null)
  // After a tap on Save with something missing: point it out until it's filled in.
  const [showMissing, setShowMissing] = useState(false)
  // Shows "Saved" on the button until the next edit.
  const [justSaved, setJustSaved] = useState(false)
  const form = useRef<HTMLDivElement>(null)

  const dirty = saved
    ? name !== saved.name ||
      endDay !== saved.endDay ||
      targets.length !== saved.targets.length ||
      targets.some(isChanged)
    : name.trim() !== (carried?.name ?? '') ||
      (carried ? targets !== carried.targets : targets.length > 0) ||
      endDay !== addMonths(today, DEFAULT_MONTHS)
  // A new period can be saved as it was filled in. Leaving it untouched loses nothing, so that doesn't ask.
  const canSave = dirty || (!saved && carried !== undefined)

  // The path this form lives on: /goals/new becomes /goals/5 after the first save.
  const [ownPath, setOwnPath] = useState(location.pathname)
  const guard = useDiscardGuard(dirty, ownPath)

  const [addedKey, setAddedKey] = useState<number | null>(null)
  const addTarget = (draft: TargetDraft) => {
    setTargets((prev) => [...prev, draft])
    setAddedKey(draft.key)
  }

  // A new card goes to its group, which can be well above the buttons that add it: show it.
  useEffect(() => {
    if (addedKey === null) return
    form.current
      ?.querySelector(`[data-target="${addedKey}"]`)
      ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [addedKey])

  async function addLift(exercise: Exercise) {
    addTarget(newLift(exercise.id!, exercise.name, await loadLifts(exercise.id!)))
  }

  async function save() {
    const trimmed = name.trim()
    if (!trimmed || targets.length === 0 || targets.some((t) => targetProblem(t))) {
      setShowMissing(true)
      // Save is always on screen, the field it complains about may not be.
      form.current?.querySelector('[data-incomplete]')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
    const typed = typedMeasurements(targets)
    if (Object.keys(typed).length > 0) await saveMeasurements(today, typed)

    const draft = { name: trimmed, startDay, endDay, targets: targets.map(toTarget) }
    let id = saved?.id
    if (id !== undefined) await updateGoal(id, draft)
    else if (carried) id = await startNewPeriod(carried.id, draft)
    else id = await createGoal(draft)

    // Stay on the page; the stored version (new targets now have an id) is the new baseline.
    const stored = (await db.goals.get(id))!
    setSaved(stored)
    setName(trimmed)
    setTargets(stored.targets.map((t, i) => editTarget(t, targets[i].key)))
    setShowMissing(false)
    setJustSaved(true)
    if (!saved) {
      // Point the URL at the new goal without a page transition (see KEEP_VIEW).
      const path = `/goals/${id}`
      setOwnPath(path)
      navigate(path, { replace: true, state: KEEP_VIEW })
    }
  }

  async function remove(id: number) {
    await deleteGoal(id)
    guard.allowLeaving()
    goBack()
  }

  return (
    <motion.div
      ref={form}
      variants={stagger(0.06, 0.05)}
      initial="hidden"
      animate="show"
      className="flex min-h-full flex-col gap-5"
    >
      <PageHeader title={saved ? 'Edit goal' : 'New goal'} back={{ label: 'Goals', onPress: goBack }} />

      <motion.div variants={fadeUp} data-incomplete={!name.trim() || undefined}>
        <TextField value={name} onChange={setName} isInvalid={showMissing && !name.trim()}>
          <Label>Name</Label>
          <Input placeholder="e.g. Summer cut" />
          <FieldError>Give this goal a name</FieldError>
        </TextField>
      </motion.div>

      <motion.section variants={fadeUp} className="flex flex-col gap-3">
        <h2 className="text-xs font-semibold tracking-wider text-muted uppercase">Deadline</h2>
        <ChipPicker
          label="Length of the goal"
          // Counted from the goal's first day, so on an older goal a short one may already be over.
          options={PERIODS.filter((n) => addMonths(startDay, Number(n)) > today)}
          value={PERIODS.find((n) => addMonths(startDay, Number(n)) === endDay) ?? null}
          onChange={(n) => setEndDay(addMonths(startDay, Number(n)))}
          renderLabel={(n) => (n === '1' ? '1 month' : `${n} months`)}
        />
        <DeadlineField day={endDay} min={addDays(today, 1)} onChange={setEndDay} />
      </motion.section>

      <motion.section variants={fadeUp} className="flex flex-col gap-3">
        <h2 className="text-xs font-semibold tracking-wider text-muted uppercase">
          Targets{targets.length > 0 && ` · ${targets.length}`}
        </h2>

        {targets.length === 0 && (
          <p
            role="status"
            data-incomplete
            className={`rounded-3xl border border-dashed px-4 py-6 text-center ${
              showMissing ? 'border-danger-soft-foreground text-danger-soft-foreground' : 'border-border text-muted'
            }`}
          >
            {showMissing ? 'Add at least one target.' : 'What do you want to reach? Add one or more targets.'}
          </p>
        )}

        <ul className="flex flex-col gap-2">
          <AnimatePresence initial={false} mode="popLayout">
            {/* One flat list, so a card keeps its place in it when the titles come and go. */}
            {groupTargets(targets).flatMap(({ kind, title, items }) => [
              title && (
                <motion.li
                  key={kind}
                  layout="position"
                  variants={rowVariants}
                  initial="enter"
                  animate="shown"
                  exit="leave"
                  transition={spring.smooth}
                  className="pt-2 pb-1 first:pt-0"
                >
                  {/* Larger than on the cards: it sits right under the section's own "Targets" title. */}
                  <h3 className="font-semibold">{title}</h3>
                </motion.li>
              ),
              ...items.map((draft) => (
                <motion.li
                  key={draft.key}
                  data-target={draft.key}
                  data-incomplete={targetProblem(draft) !== null || undefined}
                  layout="position"
                  variants={rowVariants}
                  initial="enter"
                  animate="shown"
                  exit="leave"
                  transition={spring.smooth}
                >
                  <GoalTargetFields
                    draft={draft}
                    startDay={startDay}
                    endDay={endDay}
                    showMissing={showMissing}
                    onChange={(next) => setTargets((prev) => prev.map((t) => (t.key === next.key ? next : t)))}
                    onRemove={() => setTargets((prev) => prev.filter((t) => t.key !== draft.key))}
                  />
                </motion.li>
              )),
            ])}
          </AnimatePresence>
        </ul>

        <motion.div layout="position" transition={spring.smooth} className="flex flex-col gap-2">
          <Button variant="secondary" fullWidth onPress={() => setSheet('measurement')}>
            <Plus />
            Measurement
          </Button>
          <Button variant="secondary" fullWidth onPress={() => setSheet('lift')}>
            <Plus />
            Lift
          </Button>
          {!targets.some((t) => t.kind === 'workouts') && (
            <Button variant="secondary" fullWidth onPress={() => addTarget(newWorkouts())}>
              <Plus />
              Number of workouts
            </Button>
          )}
        </motion.div>
      </motion.section>

      {saved && (
        <motion.div variants={fadeUp} className="flex justify-center pt-4">
          <ConfirmDeleteButton label="Delete" onConfirm={() => void remove(saved.id!)} />
        </motion.div>
      )}

      {/* Bottom action bar, the same as in the workout editor. */}
      <div className="sticky bottom-0 z-10 -mx-4 mt-auto bg-background px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-5 h-5 bg-linear-to-t from-background to-transparent" />
        <Button fullWidth size="lg" onPress={save} isDisabled={!canSave}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={justSaved && !dirty ? 'saved' : 'save'}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.15 }}
              className="flex items-center gap-2"
            >
              {justSaved && !dirty ? (
                <>
                  <Check aria-hidden className="size-5" />
                  Saved
                </>
              ) : (
                'Save'
              )}
            </motion.span>
          </AnimatePresence>
        </Button>
      </div>

      <MeasurementPickerSheet
        isOpen={sheet === 'measurement'}
        onOpenChange={(open) => setSheet(open ? 'measurement' : null)}
        latest={latest}
        added={new Set(targets.flatMap((t) => (t.kind === 'measurement' ? [t.measurement] : [])))}
        onPick={(m) => addTarget(newMeasurement(m, latest))}
      />
      <ExercisePickerSheet
        single
        isOpen={sheet === 'lift'}
        onOpenChange={(open) => setSheet(open ? 'lift' : null)}
        onAdd={([exercise]) => void addLift(exercise)}
      />
      <DiscardChangesDialog what="goal" guard={guard} />
    </motion.div>
  )
}

/**
 * The deadline in words, with an invisible native date input on top: a tap anywhere opens the
 * phone's own calendar (same trick as the date in MeasurementSheet).
 */
function DeadlineField({ day, min, onChange }: { day: Day; min: Day; onChange: (day: Day) => void }) {
  return (
    <div className="relative flex h-12 items-center gap-3 rounded-field border border-(--field-border) bg-field px-4 focus-within:border-accent">
      <Calendar aria-hidden className="size-5 text-muted" />
      <span className="font-medium">{formatDay(day)}</span>
      <input
        type="date"
        aria-label="Deadline"
        value={day}
        min={min}
        // The calendar's "Clear" button gives an empty string: ignored, a goal needs a deadline.
        onChange={(e) => isDay(e.target.value) && e.target.value >= min && onChange(e.target.value)}
        className="absolute inset-0 size-full cursor-pointer opacity-0 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:size-full"
      />
    </div>
  )
}

function NotFound() {
  const navigate = useNavigate()
  return (
    <motion.div variants={stagger(0.06)} initial="hidden" animate="show" className="flex flex-col items-center">
      <EmptyState Icon={TargetDart} title="Goal not found" description="It may have been deleted." />
      <motion.div variants={fadeUp}>
        <Button variant="secondary" onPress={() => navigate('/goals', { replace: true })}>
          Back to goals
        </Button>
      </motion.div>
    </motion.div>
  )
}

import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { api, ApiError } from '../lib/api'
import { fmtPace, fmtDuration } from '../lib/format'
import { useExercises, exerciseName } from '../lib/useExercises'
import {
  initLog,
  toggleSet,
  setRunActual,
  setMeta,
  restSecondsFor,
  serialize,
  completion,
} from '../lib/workoutState'
import type { WorkoutState, WorkoutBlock } from '../lib/workoutState'
import type { Session, WeeklyPlan, WorkoutLog } from '../lib/types'
import { SetRow } from '../components/SetRow'
import { RestTimer } from '../components/RestTimer'
import { ExerciseSheet } from '../components/ExerciseSheet'
import { Slider } from '../components/inputs'

const AUTOSAVE_MS = 30000

function StrengthBlockView({
  block,
  onToggle,
  onOpenExercise,
  restKey,
}: {
  block: WorkoutBlock
  onToggle: (setIdx: number, actual?: Partial<{ weight: number; reps: number }>) => void
  onOpenExercise: (id: string) => void
  restKey: number
}) {
  const exercises = useExercises()
  const doneCount = block.sets.filter((s) => s.done).length
  const showRest = doneCount > 0 && doneCount < block.sets.length
  return (
    <div className="rounded-3xl p-4 glass">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onOpenExercise(block.exerciseId)}
          className="text-left text-base font-semibold text-text underline decoration-accent/30 underline-offset-4"
        >
          {exerciseName(exercises, block.exerciseId)}
        </button>
        {showRest ? <RestTimer seconds={restSecondsFor(block)} runningKey={restKey} /> : null}
      </div>
      {block.loadHint ? <p className="mt-0.5 text-xs text-neutral">{block.loadHint}</p> : null}
      <div className="mt-3 space-y-2">
        {block.sets.map((set, si) => (
          <SetRow
            key={si}
            index={si}
            set={set}
            block={block}
            onToggle={(actual) => onToggle(si, actual)}
          />
        ))}
      </div>
    </div>
  )
}

function SkillBlockView({
  block,
  skill,
  onToggle,
  onOpenExercise,
}: {
  block: WorkoutBlock
  skill: NonNullable<Session['skillBlock']>
  onToggle: (setIdx: number, actual?: Partial<{ weight: number; reps: number }>) => void
  onOpenExercise: (id: string) => void
}) {
  const exercises = useExercises()
  const [currentId, setCurrentId] = useState(skill.drill.exerciseId)
  const [dosage, setDosage] = useState(skill.drill.dosage)
  const done = block.sets[0]?.done

  function pick(exerciseId: string, d: string) {
    setCurrentId(exerciseId)
    setDosage(d)
  }

  return (
    <div className="rounded-3xl p-4 glass">
      <div className="text-xs font-medium uppercase tracking-wide text-muted">
        Skill: {skill.skillName} · {skill.nodeName}
      </div>
      <button
        type="button"
        onClick={() => onOpenExercise(currentId)}
        className="mt-1 block text-left text-base font-semibold text-text underline decoration-accent/30 underline-offset-4"
      >
        {exerciseName(exercises, currentId)}
      </button>
      <p className="mt-0.5 text-sm text-neutral">{dosage}</p>

      <div className="mt-3 flex gap-2">
        {skill.regression ? (
          <button
            type="button"
            onClick={() => pick(skill.regression!.exerciseId, skill.regression!.dosage)}
            className="h-12 flex-1 rounded-2xl text-sm text-text glass"
          >
            Easier
          </button>
        ) : null}
        {skill.progression ? (
          <button
            type="button"
            onClick={() => pick(skill.progression!.exerciseId, skill.progression!.dosage)}
            className="h-12 flex-1 rounded-2xl text-sm text-text glass"
          >
            Harder
          </button>
        ) : null}
      </div>

      {skill.stopConditions && skill.stopConditions.length > 0 ? (
        <div className="mt-3 rounded-2xl border border-yellow/30 bg-yellow/5 p-3">
          <div className="text-xs font-medium text-yellow">Stop if</div>
          <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-text">
            {skill.stopConditions.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <button
        type="button"
        onClick={() => onToggle(0)}
        className={`mt-3 flex h-12 w-full items-center justify-center rounded-2xl border text-sm font-medium ${
          done ? 'border-accent/40 bg-accent/10 text-accent' : 'border-transparent text-text glass'
        }`}
      >
        {done ? 'Skill work done ✓' : 'Mark skill work done'}
      </button>
    </div>
  )
}

function RunBlockView({
  block,
  onSetRun,
  onOpenExercise,
}: {
  block: WorkoutBlock
  onSetRun: (actual: { distanceKm?: number; durationSeconds?: number }) => void
  onOpenExercise: (id: string) => void
}) {
  const exercises = useExercises()
  const plannedDistanceKm =
    block.plannedTimeSeconds && block.paceSecondsPerKm
      ? block.plannedTimeSeconds / block.paceSecondsPerKm
      : null
  const [distance, setDistance] = useState<number | null>(block.run?.distanceKm ?? null)
  const [minutes, setMinutes] = useState<number | null>(
    block.run?.durationSeconds ? Math.round(block.run.durationSeconds / 60) : null,
  )

  const actualPace =
    distance && minutes && distance > 0 ? Math.round((minutes * 60) / distance) : null

  return (
    <div className="rounded-3xl p-4 glass">
      <button
        type="button"
        onClick={() => onOpenExercise(block.exerciseId)}
        className="text-left text-base font-semibold text-text underline decoration-accent/30 underline-offset-4"
      >
        {exerciseName(exercises, block.exerciseId)}
      </button>
      <div className="mt-2 rounded-2xl p-3 text-sm glass">
        {block.plannedTimeSeconds ? (
          <div className="flex justify-between">
            <span className="text-neutral">Target duration</span>
            <span className="text-text">{fmtDuration(Math.round(block.plannedTimeSeconds / 60))}</span>
          </div>
        ) : null}
        {plannedDistanceKm ? (
          <div className="mt-1 flex justify-between">
            <span className="text-neutral">About</span>
            <span className="text-text">{plannedDistanceKm.toFixed(1)} km</span>
          </div>
        ) : null}
        {block.paceSecondsPerKm ? (
          <div className="mt-1 flex justify-between">
            <span className="text-neutral">Target pace{block.paceZone ? ` (${block.paceZone})` : ''}</span>
            <span className="text-text">{fmtPace(block.paceSecondsPerKm)}</span>
          </div>
        ) : null}
        {block.hrZone ? (
          <div className="mt-1 flex justify-between">
            <span className="text-neutral">Heart rate</span>
            <span className="text-text">
              Zone {block.hrZone.zone} ({block.hrZone.lo}-{block.hrZone.hi} bpm)
            </span>
          </div>
        ) : null}
      </div>

      <div className="mt-3 flex items-end gap-2">
        <label className="flex-1">
          <span className="mb-1 block text-xs text-neutral">Distance (km)</span>
          <input
            type="number"
            inputMode="decimal"
            step={0.1}
            value={distance ?? ''}
            onChange={(e) => setDistance(e.target.value === '' ? null : Number(e.target.value))}
            className="h-12 w-full rounded-2xl border border-accent-2/20 bg-surface/70 px-3 text-text outline-none focus:border-accent/50"
          />
        </label>
        <label className="flex-1">
          <span className="mb-1 block text-xs text-neutral">Time (min)</span>
          <input
            type="number"
            inputMode="numeric"
            step={1}
            value={minutes ?? ''}
            onChange={(e) => setMinutes(e.target.value === '' ? null : Number(e.target.value))}
            className="h-12 w-full rounded-2xl border border-accent-2/20 bg-surface/70 px-3 text-text outline-none focus:border-accent/50"
          />
        </label>
      </div>
      {actualPace ? (
        <p className="mt-2 text-sm text-neutral">
          Your pace: <span className="text-text">{fmtPace(actualPace)}</span>
        </p>
      ) : null}
      <button
        type="button"
        onClick={() =>
          onSetRun({
            distanceKm: distance ?? undefined,
            durationSeconds: minutes != null ? minutes * 60 : undefined,
          })
        }
        className={`mt-3 flex h-12 w-full items-center justify-center rounded-2xl border text-sm font-medium ${
          block.run?.done ? 'border-accent/40 bg-accent/10 text-accent' : 'border-transparent text-text glass'
        }`}
      >
        {block.run?.done ? 'Run logged ✓' : 'Log this run'}
      </button>
    </div>
  )
}

function FinishScreen({
  state,
  onChange,
  onSave,
  saving,
}: {
  state: WorkoutState
  onChange: (patch: Partial<WorkoutState>) => void
  onSave: () => void
  saving: boolean
}) {
  const done = state.blocks.filter((b) =>
    b.kind === 'run' ? b.run?.done : b.sets.length > 0 && b.sets.every((s) => s.done),
  ).length
  const total = state.blocks.length
  const comp = completion(state)

  const summary =
    comp === 'full'
      ? 'All blocks done.'
      : comp === 'partial'
        ? `Saved. ${done} of ${total} blocks done.`
        : 'Nothing logged yet. You can still save an empty check-in.'

  return (
    <div className="space-y-5 rounded-3xl p-5 glass-raised">
      <div>
        <span className="text-xs font-medium uppercase tracking-wide text-muted">Wrap up</span>
        <h2 className="mt-1 text-xl font-bold tracking-tight text-text">Finish up</h2>
        <p className="mt-1 text-sm text-neutral">{summary}</p>
      </div>

      <div>
        <span className="mb-1 block text-sm text-neutral">
          Effort (RPE): {state.rpe ?? 6} of 10
        </span>
        <Slider
          value={state.rpe ?? 6}
          min={1}
          max={10}
          step={1}
          onChange={(v) => onChange({ rpe: v })}
          leftLabel="Easy"
          rightLabel="All out"
        />
      </div>

      <div>
        <span className="mb-1 block text-sm text-neutral">Energy: {state.energy ?? 3} of 5</span>
        <Slider
          value={state.energy ?? 3}
          min={1}
          max={5}
          step={1}
          onChange={(v) => onChange({ energy: v })}
          leftLabel="Drained"
          rightLabel="Strong"
        />
      </div>

      <div>
        <span className="mb-1 block text-sm text-neutral">Any pain?</span>
        <div className="grid grid-cols-3 gap-2">
          {['none', 'mild', 'concerning'].map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => onChange({ pain: p })}
              className={`h-12 rounded-2xl border text-sm capitalize ${
                state.pain === p
                  ? 'border-accent/60 bg-gradient-to-br from-accent/25 to-accent-2/15 text-text'
                  : 'glass text-neutral'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      <label className="block">
        <span className="mb-1 block text-sm text-neutral">Note (optional)</span>
        <textarea
          value={state.note}
          onChange={(e) => onChange({ note: e.target.value })}
          rows={2}
          className="w-full rounded-2xl border border-accent-2/20 bg-surface/70 px-3 py-2 text-text outline-none focus:border-accent/50"
        />
      </label>

      <button
        type="button"
        disabled={saving}
        onClick={onSave}
        className="flex h-12 w-full items-center justify-center rounded-2xl bg-gradient-to-br from-accent to-accent-2 text-base font-semibold text-bg accent-glow disabled:opacity-50"
      >
        {saving ? 'Saving...' : 'Save session'}
      </button>
    </div>
  )
}

export function Workout() {
  const { sessionId } = useParams()
  const navigate = useNavigate()

  const [session, setSession] = useState<Session | null>(null)
  const [state, setState] = useState<WorkoutState | null>(null)
  const [phase, setPhase] = useState<'load' | 'work' | 'finish'>('load')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [openExercise, setOpenExercise] = useState<string | null>(null)
  const [restKey, setRestKey] = useState(0)

  // Keep the latest state in a ref so autosave / unload handlers always read
  // the current value without re-subscribing every render.
  const stateRef = useRef<WorkoutState | null>(null)
  stateRef.current = state

  useEffect(() => {
    let cancelled = false

    async function boot() {
      try {
        const [plan, allWorkouts, inProgress] = await Promise.all([
          api.get<WeeklyPlan>('/api/plans/current'),
          api.get<WorkoutLog[]>('/api/workouts'),
          api.get<WorkoutLog[]>('/api/workouts/in-progress'),
        ])
        if (cancelled) return

        const found = plan.sessions.find((s) => s.id === sessionId) ?? null
        if (!found) {
          setError('This session is no longer in your plan.')
          setPhase('work')
          return
        }
        setSession(found)

        // Last exposure: most recent completed log of the same session type.
        const lastExposure =
          allWorkouts
            .filter((w) => !w.inProgress && w.sessionType === found.type)
            .slice(-1)[0] ?? null

        const fresh = initLog(found, lastExposure)
        // Resume: a matching in-progress log takes precedence over a clean init
        // for its meta (rpe/pain/energy/note); block progress is re-derived from
        // the plan, and any logged strength/skill sets are re-applied by id.
        const resume = inProgress.find((w) => w.sessionId === sessionId)
        setState(resume ? applyResume(fresh, resume) : { ...fresh, weekId: plan.weekId })
        setPhase('work')
      } catch (err) {
        if (cancelled) return
        setError(err instanceof ApiError ? err.message : 'Could not load this session.')
        setPhase('work')
      }
    }

    boot()
    return () => {
      cancelled = true
    }
  }, [sessionId])

  // Autosave: every 30s while working, and once on unload. Both carry
  // inProgress:true; only the explicit Save sends inProgress:false.
  useEffect(() => {
    if (phase !== 'work') return
    const id = setInterval(() => {
      const s = stateRef.current
      if (s) void api.post('/api/workouts', serialize(s, true)).catch(() => {})
    }, AUTOSAVE_MS)

    const onUnload = () => {
      const s = stateRef.current
      if (!s) return
      // sendBeacon survives page unload where fetch may be cancelled.
      const body = new Blob([JSON.stringify(serialize(s, true))], {
        type: 'application/json',
      })
      navigator.sendBeacon?.('/api/workouts', body)
    }
    window.addEventListener('beforeunload', onUnload)

    return () => {
      clearInterval(id)
      window.removeEventListener('beforeunload', onUnload)
    }
  }, [phase])

  const skill = session?.skillBlock ?? null

  function bumpRest() {
    setRestKey((k) => k + 1)
  }

  async function save() {
    if (!state) return
    setSaving(true)
    setError(null)
    try {
      await api.post('/api/workouts', serialize(state, false))
      navigate('/')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save the session.')
      setSaving(false)
    }
  }

  const blocks = useMemo(() => state?.blocks ?? [], [state])

  if (phase === 'load') return <div className="p-4 text-neutral">Loading session...</div>

  if (phase === 'finish' && state) {
    return (
      <div className="p-4 pb-24">
        <FinishScreen
          state={state}
          onChange={(patch) => setState((s) => (s ? setMeta(s, patch) : s))}
          onSave={save}
          saving={saving}
        />
        {error ? (
          <p className="mt-3 rounded-xl border border-red/40 bg-red/10 p-2 text-sm text-red">
            {error}
          </p>
        ) : null}
        <button
          type="button"
          onClick={() => setPhase('work')}
          className="mt-3 w-full text-center text-sm text-neutral underline underline-offset-2"
        >
          Back to the workout
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-3 p-4 pb-24">
      <div className="flex items-center justify-between px-1">
        <h1 className="text-xl font-bold tracking-tight text-text">{session?.title ?? 'Workout'}</h1>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="flex h-9 items-center rounded-full px-3 text-sm text-neutral glass"
        >
          Close
        </button>
      </div>

      {error ? (
        <p className="rounded-xl border border-red/40 bg-red/10 p-2 text-sm text-red">{error}</p>
      ) : null}

      {blocks.map((block, bi) => {
        if (block.kind === 'run') {
          return (
            <RunBlockView
              key={bi}
              block={block}
              onSetRun={(actual) =>
                setState((s) => (s ? setRunActual(s, bi, actual) : s))
              }
              onOpenExercise={setOpenExercise}
            />
          )
        }
        if (block.kind === 'skill' && skill) {
          return (
            <SkillBlockView
              key={bi}
              block={block}
              skill={skill}
              onToggle={(si, actual) => {
                setState((s) => (s ? toggleSet(s, bi, si, actual) : s))
              }}
              onOpenExercise={setOpenExercise}
            />
          )
        }
        return (
          <StrengthBlockView
            key={bi}
            block={block}
            restKey={restKey}
            onToggle={(si, actual) => {
              setState((s) => (s ? toggleSet(s, bi, si, actual) : s))
              bumpRest()
            }}
            onOpenExercise={setOpenExercise}
          />
        )
      })}

      <button
        type="button"
        onClick={() => setPhase('finish')}
        className="flex h-12 w-full items-center justify-center rounded-2xl bg-gradient-to-br from-accent to-accent-2 text-base font-semibold text-bg accent-glow"
      >
        Finish session
      </button>

      <ExerciseSheet
        exerciseId={openExercise}
        onClose={() => setOpenExercise(null)}
        onOpenExercise={(id) => setOpenExercise(id)}
      />
    </div>
  )
}

// Re-apply a saved in-progress log onto a fresh init: carry the finish-screen
// meta and re-mark strength/skill sets that were logged by exercise id.
function applyResume(fresh: WorkoutState, saved: WorkoutLog): WorkoutState {
  let next: WorkoutState = setMeta(fresh, {
    rpe: saved.rpe ?? null,
    pain: typeof saved.pain === 'string' ? saved.pain : 'none',
    energy: typeof saved.energy === 'number' ? saved.energy : null,
    note: saved.note ?? '',
    weekId: saved.weekId ?? fresh.weekId,
  })

  // Count logged sets per exercise id, then mark that many sets done per block.
  const strengthByEx = new Map<string, number>()
  for (const s of saved.strengthSets ?? []) {
    strengthByEx.set(s.exerciseId, (strengthByEx.get(s.exerciseId) ?? 0) + 1)
  }
  const skillByEx = new Set((saved.skillWork ?? []).map((s) => s.exerciseId))

  next = {
    ...next,
    blocks: next.blocks.map((block) => {
      if (block.kind === 'run') {
        if (saved.runSummary) {
          const dist = saved.runSummary.distanceKm
          return {
            ...block,
            run: {
              done: true,
              distanceKm: dist,
              durationSeconds: Math.round(saved.runSummary.avgPaceSecPerKm * dist),
            },
          }
        }
        return block
      }
      if (block.kind === 'skill') {
        if (skillByEx.has(block.exerciseId)) {
          return { ...block, sets: block.sets.map((s) => ({ ...s, done: true })) }
        }
        return block
      }
      const doneN = strengthByEx.get(block.exerciseId) ?? 0
      return {
        ...block,
        sets: block.sets.map((s, i) => (i < doneN ? { ...s, done: true } : s)),
      }
    }),
  }
  return { ...next, completion: completion(next) }
}

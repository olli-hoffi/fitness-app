import { useState } from 'react'
import { Sheet } from './Sheet'
import { ExerciseSheet } from './ExerciseSheet'
import { useExercises, exerciseName } from '../lib/useExercises'
import { fmtPace, fmtDuration } from '../lib/format'
import type { Session, MainWorkItem, Fallback, HrZone, WeeklyPlan, Capacity } from '../lib/types'
import { api, ApiError } from '../lib/api'

const DAYS: Array<{ value: string; label: string }> = [
  { value: 'mon', label: 'Mon' },
  { value: 'tue', label: 'Tue' },
  { value: 'wed', label: 'Wed' },
  { value: 'thu', label: 'Thu' },
  { value: 'fri', label: 'Fri' },
  { value: 'sat', label: 'Sat' },
  { value: 'sun', label: 'Sun' },
]

function hrZoneLabel(z: HrZone): string {
  return `Zone ${z.zone} (${z.lo}-${z.hi} bpm)`
}

function targetLine(item: MainWorkItem): string {
  const parts: string[] = []
  if (item.sets && item.reps) parts.push(`${item.sets} x ${item.reps}`)
  else if (item.sets && item.timeSeconds) parts.push(`${item.sets} x ${item.timeSeconds}s`)
  else if (item.timeSeconds) parts.push(fmtDuration(Math.round(item.timeSeconds / 60)))
  if (item.loadHint) parts.push(item.loadHint)
  return parts.join(' · ')
}

function ExerciseLine({
  item,
  onOpen,
}: {
  item: MainWorkItem
  onOpen: (id: string) => void
}) {
  const exercises = useExercises()
  return (
    <li className="flex items-start justify-between gap-3 py-1.5">
      <button
        type="button"
        onClick={() => onOpen(item.exerciseId)}
        className="text-left text-sm text-text underline decoration-white/20 underline-offset-2"
      >
        {exerciseName(exercises, item.exerciseId)}
      </button>
      <span className="shrink-0 text-right text-sm text-neutral">{targetLine(item)}</span>
    </li>
  )
}

function RunTargets({ item }: { item: MainWorkItem }) {
  return (
    <div className="rounded-2xl p-3 text-sm glass">
      {item.timeSeconds ? (
        <div className="flex justify-between">
          <span className="text-neutral">Duration</span>
          <span className="text-text">{fmtDuration(Math.round(item.timeSeconds / 60))}</span>
        </div>
      ) : null}
      {item.paceSecondsPerKm ? (
        <div className="mt-1 flex justify-between">
          <span className="text-neutral">Target pace{item.paceZone ? ` (${item.paceZone})` : ''}</span>
          <span className="text-text">{fmtPace(item.paceSecondsPerKm)}</span>
        </div>
      ) : null}
      {item.hrZone ? (
        <div className="mt-1 flex justify-between">
          <span className="text-neutral">Heart rate</span>
          <span className="text-text">{hrZoneLabel(item.hrZone)}</span>
        </div>
      ) : null}
    </div>
  )
}

function IdList({ ids, label, onOpen }: { ids: string[]; label: string; onOpen: (id: string) => void }) {
  const exercises = useExercises()
  if (!ids || ids.length === 0) return null
  return (
    <div className="mb-4">
      <h3 className="mb-1 text-xs font-medium uppercase tracking-wide text-neutral">{label}</h3>
      <div className="flex flex-wrap gap-2">
        {ids.map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => onOpen(id)}
            className="rounded-full px-3 py-1.5 text-sm text-text glass"
          >
            {exerciseName(exercises, id)}
          </button>
        ))}
      </div>
    </div>
  )
}

function FallbackCard({
  fallback,
  tone,
  label,
  onOpen,
}: {
  fallback: Fallback
  tone: 'yellow' | 'red'
  label: string
  onOpen: (id: string) => void
}) {
  const border = tone === 'yellow' ? 'border-yellow/40' : 'border-red/40'
  const dot = tone === 'yellow' ? 'text-yellow' : 'text-red'
  const tint = tone === 'yellow' ? 'bg-yellow/5' : 'bg-red/5'
  return (
    <div className={`mb-3 rounded-2xl border ${border} ${tint} p-3`}>
      <div className="flex items-center gap-2">
        <span className={dot}>●</span>
        <span className="text-sm font-medium text-text">
          {label}: {fallback.title}
        </span>
      </div>
      {fallback.changes ? <p className="mt-1 text-xs text-neutral">{fallback.changes}</p> : null}
      <ul className="mt-2">
        {(fallback.mainWork ?? []).map((item, i) => (
          <ExerciseLine key={`${item.exerciseId}-${i}`} item={item} onOpen={onOpen} />
        ))}
      </ul>
    </div>
  )
}

interface SessionDetailProps {
  session: Session | null
  plan: WeeklyPlan
  capacity?: Capacity | null
  onClose: () => void
  onMoved: (plan: WeeklyPlan) => void
  onStart?: (session: Session) => void
}

// The session sheet: full breakdown, why disclosure, both fallbacks and a
// move-to-day action that offers only legal days: free of other sessions and,
// when the baseline capacity is known, inside the training-day set with the
// rest day excluded. If the API still rejects a move it returns the reason as
// `detail`; we show that text.
export function SessionDetail({ session, plan, capacity, onClose, onMoved, onStart }: SessionDetailProps) {
  const [showWhy, setShowWhy] = useState(false)
  const [showMove, setShowMove] = useState(false)
  const [moveError, setMoveError] = useState<string | null>(null)
  const [moving, setMoving] = useState(false)
  const [openExercise, setOpenExercise] = useState<string | null>(null)

  if (!session) return null

  const isRun = session.type.startsWith('run')
  const isRest = session.type === 'rest'

  // Legal target days: unoccupied weekdays that the baseline allows training
  // on (trainingDays plus the long-session day, never the rest day), plus the
  // session's own day. The API stays the final authority and will 400 with a
  // reason if a move is still not allowed.
  const occupied = new Set(
    plan.sessions.filter((s) => s.type !== 'rest' && s.id !== session.id).map((s) => s.day),
  )
  const allowedDays = capacity
    ? new Set(
        [...capacity.trainingDays, capacity.longSessionDay].filter(
          (d) => d && d !== capacity.restDay,
        ),
      )
    : null
  const candidateDays = DAYS.filter(
    (d) =>
      d.value === session.day ||
      (!occupied.has(d.value) && (!allowedDays || allowedDays.has(d.value))),
  )

  async function moveTo(day: string) {
    if (!session) return
    const target = plan.sessions.find((s) => s.day === day)
    if (!target) return
    setMoving(true)
    setMoveError(null)
    try {
      const updated = await api.post<WeeklyPlan>(
        `/api/plans/${plan.weekId}/sessions/${session.id}/move`,
        { date: target.date },
      )
      onMoved(updated)
      setShowMove(false)
      onClose()
    } catch (err) {
      // Surface the server's reason verbatim; never swallow it.
      setMoveError(err instanceof ApiError ? err.message : 'Could not move the session.')
    } finally {
      setMoving(false)
    }
  }

  return (
    <>
      <Sheet open={session !== null} onClose={onClose} title={session.title}>
        <p className="mb-3 text-sm text-neutral">
          {fmtDuration(session.durationMin)}
          {session.intensity ? ` · ${session.intensity}` : ''}
        </p>

        {session.purpose ? <p className="mb-4 text-sm text-text">{session.purpose}</p> : null}

        {isRest ? (
          <p className="rounded-2xl border border-accent/30 bg-accent/10 p-3 text-sm text-text">
            {session.why}
          </p>
        ) : (
          <>
            <IdList ids={session.warmup ?? []} label="Warm-up" onOpen={setOpenExercise} />

            <div className="mb-4">
              <h3 className="mb-1 text-xs font-medium uppercase tracking-wide text-neutral">
                Main work
              </h3>
              {isRun ? (
                (session.mainWork ?? []).map((item, i) => <RunTargets key={i} item={item} />)
              ) : (
                <ul>
                  {(session.mainWork ?? []).map((item, i) => (
                    <ExerciseLine key={`${item.exerciseId}-${i}`} item={item} onOpen={setOpenExercise} />
                  ))}
                </ul>
              )}
            </div>

            {session.skillBlock ? (
              <div className="mb-4">
                <h3 className="mb-1 text-xs font-medium uppercase tracking-wide text-neutral">
                  Skill: {session.skillBlock.skillName} · {session.skillBlock.nodeName}
                </h3>
                <ul>
                  <ExerciseLine
                    item={{
                      exerciseId: session.skillBlock.drill.exerciseId,
                      note: session.skillBlock.drill.dosage,
                    }}
                    onOpen={setOpenExercise}
                  />
                </ul>
                <p className="mt-1 text-xs text-neutral">{session.skillBlock.drill.dosage}</p>
              </div>
            ) : null}

            <IdList ids={session.cooldown ?? []} label="Cool-down" onOpen={setOpenExercise} />

            {session.fallbackYellow ? (
              <FallbackCard
                fallback={session.fallbackYellow}
                tone="yellow"
                label="If low on energy"
                onOpen={setOpenExercise}
              />
            ) : null}
            {session.fallbackRed ? (
              <FallbackCard
                fallback={session.fallbackRed}
                tone="red"
                label="If you need to back off"
                onOpen={setOpenExercise}
              />
            ) : null}
          </>
        )}

        {session.why ? (
          <div className="mt-2">
            <button
              type="button"
              onClick={() => setShowWhy((v) => !v)}
              className="text-sm text-neutral underline underline-offset-2"
            >
              {showWhy ? 'Hide reasoning' : 'Why this session?'}
            </button>
            {showWhy ? <p className="mt-2 text-sm text-text">{session.why}</p> : null}
          </div>
        ) : null}

        {!isRest ? (
          <div className="mt-6 space-y-2">
            {onStart ? (
              <button
                type="button"
                onClick={() => onStart(session)}
                className="flex h-12 w-full items-center justify-center rounded-2xl bg-gradient-to-br from-accent to-accent-2 text-base font-semibold text-bg accent-glow"
              >
                Start session
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setShowMove((v) => !v)}
              className="flex h-12 w-full items-center justify-center rounded-2xl text-base text-text glass"
            >
              Move to another day
            </button>
          </div>
        ) : null}

        {showMove ? (
          <div className="mt-3 rounded-2xl p-3 glass">
            <p className="mb-2 text-xs text-neutral">Pick a day to swap with:</p>
            <div className="flex flex-wrap gap-2">
              {candidateDays.map((d) => (
                <button
                  key={d.value}
                  type="button"
                  disabled={moving || d.value === session.day}
                  onClick={() => moveTo(d.value)}
                  className={`h-12 min-w-14 rounded-2xl border px-3 text-sm ${
                    d.value === session.day
                      ? 'border-white/5 text-muted'
                      : 'border-accent/40 text-text'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
            {moveError ? (
              <p className="mt-2 rounded-xl border border-red/40 bg-red/10 p-2 text-sm text-red">
                {moveError}
              </p>
            ) : null}
          </div>
        ) : null}
      </Sheet>

      <ExerciseSheet
        exerciseId={openExercise}
        onClose={() => setOpenExercise(null)}
        onOpenExercise={(id) => setOpenExercise(id)}
      />
    </>
  )
}

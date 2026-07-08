import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, ApiError } from '../lib/api'
import { fmtDate, fmtDuration } from '../lib/format'
import { isoWeekId, localIsoDate, mainWorkPreview, weekSummary } from '../lib/planUi'
import { sessionKind } from '../lib/todayUi'
import type { SessionKind } from '../lib/todayUi'
import { exerciseName, useExercises } from '../lib/useExercises'
import type { Baseline, Session, WeeklyPlan } from '../lib/types'
import { BlockStrip } from '../components/BlockStrip'
import { SessionDetail } from '../components/SessionDetail'
import { GlassCard } from '../components/GlassCard'
import { StatTile } from '../components/StatTile'

function svg(path: ReactNode) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden
    >
      {path}
    </svg>
  )
}

// Session-family glyphs for the day cards, matching the week strip's color
// language on Today (strength=accent, run=accent-2, skill=yellow, ...).
const KIND_META: Record<SessionKind, { icon: ReactNode; chip: string; name: string }> = {
  strength: {
    icon: svg(<path d="M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11" />),
    chip: 'bg-accent/15 text-accent',
    name: 'Strength',
  },
  run: {
    icon: svg(<path d="M13 3 5 13.5h5.5L11 21l8-10.5h-5.5L13 3z" />),
    chip: 'bg-accent-2/20 text-accent-2',
    name: 'Run',
  },
  skill: {
    icon: svg(
      <path d="m12 3.5 2.5 5.2 5.7.7-4.2 3.9 1.1 5.6L12 16.2l-5.1 2.7 1.1-5.6-4.2-3.9 5.7-.7L12 3.5z" />,
    ),
    chip: 'bg-yellow/15 text-yellow',
    name: 'Skill',
  },
  mobility: {
    icon: svg(<path d="M3 12c2-3.5 4-3.5 6 0s4 3.5 6 0 4-3.5 6 0" />),
    chip: 'bg-neutral/15 text-neutral',
    name: 'Mobility',
  },
  rest: {
    icon: svg(<path d="M20.4 13.2A8.4 8.4 0 1 1 10.8 3.6a6.8 6.8 0 0 0 9.6 9.6z" />),
    chip: 'bg-accent/15 text-accent',
    name: 'Rest',
  },
  other: {
    icon: svg(
      <>
        <circle cx="12" cy="12" r="8.5" />
        <circle cx="12" cy="12" r="1.6" />
      </>,
    ),
    chip: 'bg-mint/15 text-mint',
    name: 'Session',
  },
}

// Intensity as a heat cue: hard runs hot, easy runs green. Rest and unknown
// intensities get the calm neutral chip.
const INTENSITY_BADGE: Record<string, string> = {
  hard: 'border-red/35 bg-red/10 text-red',
  moderate: 'border-yellow/35 bg-yellow/10 text-yellow',
  easy: 'border-accent/35 bg-accent/10 text-accent',
}

function IntensityBadge({ intensity }: { intensity: string }) {
  const tone = INTENSITY_BADGE[intensity]
  if (!tone) return null
  return (
    <span
      className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${tone}`}
    >
      {intensity}
    </span>
  )
}

// A denser day card: weekday + date with a today marker, session-family
// glyph, intensity heat badge, duration and a compact main-work preview.
// Tapping still opens the full session sheet.
function DayCard({
  session,
  isToday,
  onTap,
}: {
  session: Session
  isToday: boolean
  onTap: () => void
}) {
  const exercises = useExercises()
  const isRest = session.type === 'rest'
  const kind = sessionKind(session.type)
  const meta = KIND_META[kind]
  const preview = mainWorkPreview(session, (id) => exerciseName(exercises, id))

  return (
    <button
      type="button"
      onClick={onTap}
      className={`flex min-h-[72px] w-full items-center gap-3 rounded-2xl p-4 text-left glass ${
        isToday ? 'ring-2 ring-accent/60 accent-glow' : isRest ? 'ring-1 ring-accent/25' : ''
      }`}
    >
      <span
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${meta.chip}`}
        aria-hidden
      >
        {meta.icon}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span
            className={`text-xs font-semibold uppercase tracking-wide ${
              isToday ? 'text-accent' : 'text-muted'
            }`}
          >
            {fmtDate(session.date)}
          </span>
          {isToday ? (
            <span className="rounded-full bg-accent/15 px-1.5 py-px text-[10px] font-bold uppercase tracking-wide text-accent">
              Today
            </span>
          ) : null}
        </div>
        <div className="mt-0.5 truncate text-sm font-semibold text-text">{session.title}</div>
        {isRest ? (
          <div className="mt-0.5 text-xs text-accent">Recovery, on purpose</div>
        ) : (
          <div className="mt-0.5 truncate text-xs text-neutral">
            {fmtDuration(session.durationMin)}
            {preview ? ` · ${preview}` : ''}
            {session.status === 'swapped-red' ? ' · backed off today' : ''}
          </div>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {!isRest ? <IntensityBadge intensity={session.intensity} /> : null}
        <span className="text-neutral" aria-hidden>
          ›
        </span>
      </div>
    </button>
  )
}

// The week-summary stat row, computed from the plan's sessions.
function WeekSummaryRow({ sessions }: { sessions: Session[] }) {
  const summary = weekSummary(sessions)
  const long = summary.longestSession
  return (
    <div className="grid grid-cols-3 gap-2">
      <StatTile
        label="Sessions"
        value={summary.sessionCount}
        hint={`${summary.hardCount} hard`}
      />
      <StatTile label="Time" value={fmtDuration(summary.totalMinutes)} hint="planned" />
      <StatTile
        label="Long day"
        value={long ? long.day.charAt(0).toUpperCase() + long.day.slice(1) : 'None'}
        hint={long ? fmtDuration(long.durationMin) : 'nothing long yet'}
      />
    </div>
  )
}

// Skeleton frames for the no-plan state: the roadmap and the seven day cards
// keep their shape so the screen never looks broken while there is nothing
// to show yet.
function RoadmapSkeleton() {
  return (
    <section className="rounded-3xl p-5 glass-raised">
      <div className="text-[11px] font-semibold uppercase tracking-wide text-muted">
        Training cycle
      </div>
      <div className="mt-2 animate-pulse space-y-3" aria-hidden>
        <div className="h-5 w-40 rounded-full bg-accent-2/15" />
        <div className="h-3 w-56 rounded-full bg-accent-2/10" />
        <div className="flex gap-2 pt-1">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex-1 space-y-1.5">
              <div className="h-2 rounded-full bg-accent-2/15" />
              <div className="mx-auto h-2 w-10 rounded-full bg-accent-2/10" />
            </div>
          ))}
        </div>
      </div>
      <p className="mt-4 text-sm text-neutral">
        Your block roadmap appears here once the week is planned.
      </p>
    </section>
  )
}

const SKELETON_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

function DaySkeletons() {
  return (
    <div className="space-y-2">
      {SKELETON_DAYS.map((day) => (
        <div key={day} className="flex min-h-[72px] items-center gap-3 rounded-2xl p-4 glass">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent-2/10 text-xs font-semibold uppercase text-muted">
            {day}
          </span>
          <div className="flex-1 animate-pulse space-y-2" aria-hidden>
            <div className="h-3 w-24 rounded-full bg-accent-2/15" />
            <div className="h-2.5 w-40 rounded-full bg-accent-2/10" />
          </div>
        </div>
      ))}
    </div>
  )
}

export function PlanWeek() {
  const navigate = useNavigate()
  const [plan, setPlan] = useState<WeeklyPlan | null>(null)
  const [baseline, setBaseline] = useState<Baseline | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState<Session | null>(null)
  const [confirmRegen, setConfirmRegen] = useState(false)
  const [regenerating, setRegenerating] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [showExplanations, setShowExplanations] = useState(false)

  const todayIso = useMemo(() => localIsoDate(new Date()), [])

  useEffect(() => {
    let cancelled = false
    Promise.all([
      // A 404 here just means no plan for this week yet: show the skeleton
      // frames with the generate call-to-action instead of an error.
      api.get<WeeklyPlan>('/api/plans/current').catch((err) => {
        if (err instanceof ApiError && err.status === 404) return null
        throw err
      }),
      // The baseline narrows the move-to-day picker and gates the generate
      // CTA; missing just means "route to onboarding first".
      api.get<Baseline>('/api/baseline').catch(() => null),
    ])
      .then(([p, b]) => {
        if (!cancelled) {
          setPlan(p)
          setBaseline(b)
          setLoading(false)
        }
      })
      .catch((err) => {
        if (cancelled) return
        setError(err instanceof ApiError ? err.message : 'Could not load the plan.')
        setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  async function regenerate() {
    if (!plan) return
    setRegenerating(true)
    setError(null)
    try {
      const fresh = await api.post<WeeklyPlan>(`/api/plans/generate?week=${plan.weekId}`)
      setPlan(fresh)
      setConfirmRegen(false)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not rebuild the plan.')
    } finally {
      setRegenerating(false)
    }
  }

  // First plan for the current ISO week, from the no-plan state.
  async function generateWeek() {
    setGenerating(true)
    setError(null)
    try {
      const fresh = await api.post<WeeklyPlan>(`/api/plans/generate?week=${isoWeekId(new Date())}`)
      setPlan(fresh)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not generate the plan.')
    } finally {
      setGenerating(false)
    }
  }

  const orderedSessions = useMemo(
    () => (plan ? [...plan.sessions].sort((a, b) => a.date.localeCompare(b.date)) : []),
    [plan],
  )

  if (loading) return <div className="p-4 text-neutral">Loading your week...</div>

  if (!plan)
    return (
      <div className="space-y-4 p-4 pb-28">
        <RoadmapSkeleton />

        {error ? (
          <p className="rounded-2xl border border-red/40 bg-red/10 p-3 text-sm text-red">{error}</p>
        ) : null}

        <GlassCard>
          <p className="text-sm text-text">
            {baseline
              ? 'No plan for this week yet. Build it from your baseline in one tap.'
              : 'No plan yet. Set up your baseline first and the planner takes it from there.'}
          </p>
          {baseline ? (
            <button
              type="button"
              disabled={generating}
              onClick={generateWeek}
              className="mt-4 flex h-12 w-full items-center justify-center rounded-2xl bg-gradient-to-br from-accent to-accent-2 text-base font-semibold text-bg accent-glow disabled:opacity-40"
            >
              {generating ? 'Building your week...' : 'Generate your week'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => navigate('/onboarding')}
              className="mt-4 flex h-12 w-full items-center justify-center rounded-2xl bg-gradient-to-br from-accent to-accent-2 text-base font-semibold text-bg accent-glow"
            >
              Set up my plan
            </button>
          )}
        </GlassCard>

        <DaySkeletons />
      </div>
    )

  return (
    <div className="space-y-4 p-4 pb-28">
      <BlockStrip
        blockType={plan.blockType}
        position={plan.blockPosition}
        adaptationTarget={plan.mainAdaptationTarget}
      />

      {error ? (
        <p className="rounded-2xl border border-red/40 bg-red/10 p-3 text-sm text-red">{error}</p>
      ) : null}

      <WeekSummaryRow sessions={plan.sessions} />

      <div className="space-y-2">
        {orderedSessions.map((session) => (
          <DayCard
            key={session.id}
            session={session}
            isToday={session.date === todayIso}
            onTap={() => setSelected(session)}
          />
        ))}
      </div>

      {plan.explanations && plan.explanations.length > 0 ? (
        <div>
          <button
            type="button"
            onClick={() => setShowExplanations((v) => !v)}
            className="text-sm text-neutral underline underline-offset-2"
          >
            {showExplanations ? 'Hide the reasoning' : 'How this week was built'}
          </button>
          {showExplanations ? (
            <ul className="mt-2 space-y-1 rounded-2xl p-4 glass">
              {plan.explanations.map((line, i) => (
                <li key={i} className="text-sm text-text">
                  {line}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      <div className="pt-2">
        {!confirmRegen ? (
          <button
            type="button"
            onClick={() => setConfirmRegen(true)}
            className="flex h-12 w-full items-center justify-center rounded-2xl border border-accent-2/25 text-sm text-neutral glass"
          >
            Rebuild this week
          </button>
        ) : (
          <GlassCard>
            <p className="text-sm text-text">
              Rebuild the week from scratch? Any moves you made will be replaced by a fresh plan.
            </p>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmRegen(false)}
                className="flex h-12 flex-1 items-center justify-center rounded-2xl border border-accent-2/25 text-sm text-text glass"
              >
                Keep this one
              </button>
              <button
                type="button"
                disabled={regenerating}
                onClick={regenerate}
                className="h-12 flex-1 rounded-2xl bg-gradient-to-br from-accent to-accent-2 text-sm font-semibold text-bg disabled:opacity-40"
              >
                {regenerating ? 'Rebuilding...' : 'Rebuild'}
              </button>
            </div>
          </GlassCard>
        )}
      </div>

      <SessionDetail
        session={selected}
        plan={plan}
        capacity={baseline?.capacity ?? null}
        onClose={() => setSelected(null)}
        onMoved={(updated) => setPlan(updated)}
        onStart={(session) => navigate(`/workout/${session.id}`)}
      />
    </div>
  )
}

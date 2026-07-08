import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { fmtDate, fmtDuration } from '../lib/format'
import type {
  Baseline,
  ReadinessResponse,
  ReadinessResult,
  ScoreMap,
  Session,
  TodayResponse,
  WeeklyPlan,
  WorkoutLog,
} from '../lib/types'
import { loggedSessionIds, trainingScore, weekStripDays } from '../lib/todayUi'
import { StatusPill } from '../components/StatusPill'
import { ReadinessCheckForm } from '../components/ReadinessCheckForm'
import { Hero } from '../components/Hero'
import { GlassCard } from '../components/GlassCard'
import { StatTile } from '../components/StatTile'
import { ActionCircle } from '../components/ActionCircle'
import { TrainingScoreRing } from '../components/TrainingScoreRing'
import { WeekStrip } from '../components/WeekStrip'

const STATUS_HEADLINE: Record<'green' | 'yellow' | 'red', string> = {
  green: 'Good to go',
  yellow: 'Ease into it',
  red: 'Back off today',
}

const STATUS_TONE: Record<'green' | 'yellow' | 'red', 'accent' | 'yellow' | 'red'> = {
  green: 'accent',
  yellow: 'yellow',
  red: 'red',
}

function svg(path: ReactNode) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-6 w-6"
      aria-hidden
    >
      {path}
    </svg>
  )
}

const ICONS = {
  check: svg(<><path d="M20 6 9 17l-5-5" /></>),
  play: svg(<><path d="M8 5v14l11-7z" /></>),
  meal: svg(<><path d="M6 3v7a3 3 0 0 0 6 0V3M9 3v18" /><path d="M17 3c-1.5 1-2.5 3-2.5 6s1 4.5 2.5 5v7" /></>),
  more: svg(<><circle cx="5" cy="12" r="1.4" /><circle cx="12" cy="12" r="1.4" /><circle cx="19" cy="12" r="1.4" /></>),
}

// A row of circular action buttons under the hero.
function ActionRow({ onSession }: { onSession: (() => void) | null }) {
  const navigate = useNavigate()
  return (
    <div className="flex gap-3 px-1">
      <ActionCircle icon={ICONS.check} label="Check in" onClick={() => navigate('/progress')} />
      <ActionCircle
        icon={ICONS.play}
        label="Session"
        primary
        disabled={!onSession}
        onClick={onSession ?? undefined}
      />
      <ActionCircle icon={ICONS.meal} label="Log meal" onClick={() => navigate('/nutrition')} />
      <ActionCircle icon={ICONS.more} label="More" onClick={() => navigate('/settings')} />
    </div>
  )
}

// The headline panel: training-score dial plus caption, tap-through to the
// Progress dashboard where the 9 domains live in full.
function TrainingScorePanel({ score }: { score: number | null }) {
  const navigate = useNavigate()
  return (
    <button
      type="button"
      onClick={() => navigate('/progress')}
      className="flex w-full items-center gap-5 rounded-3xl p-5 text-left glass-raised"
    >
      <TrainingScoreRing score={score} size={104} />
      <div className="min-w-0 flex-1">
        <div className="text-xs font-medium uppercase tracking-wide text-muted">
          Training score
        </div>
        <div className="mt-1 text-lg font-semibold leading-snug text-text">
          {score !== null ? `${score} of 100` : 'Not scored yet'}
        </div>
        <p className="mt-1 text-xs text-neutral">balance across your 9 domains</p>
      </div>
      <span className="text-neutral" aria-hidden>
        ›
      </span>
    </button>
  )
}

// The week-at-a-glance card: Mon..Sun strip plus the done/planned counter.
function WeekGlanceCard({
  plan,
  todayIso,
  workouts,
  done,
  planned,
}: {
  plan: WeeklyPlan | null
  todayIso: string
  workouts: WorkoutLog[] | null
  done: number
  planned: number
}) {
  const navigate = useNavigate()
  const days = weekStripDays(plan?.sessions ?? null, todayIso, loggedSessionIds(workouts))
  return (
    <GlassCard>
      <div className="flex items-baseline justify-between">
        <span className="text-xs font-medium uppercase tracking-wide text-muted">This week</span>
        <span className="text-xs text-neutral">
          {planned > 0 ? `${done}/${planned} sessions done` : 'no plan yet'}
        </span>
      </div>
      <div className="mt-3">
        <WeekStrip days={days} onSelect={() => navigate('/plan')} />
      </div>
    </GlassCard>
  )
}

function FactorBreakdown({ readiness }: { readiness: ReadinessResult }) {
  const flagged = readiness.factors.filter((f) => f.points > 0)
  if (flagged.length === 0) {
    return <p className="mt-2 text-sm text-neutral">Everything looks steady today.</p>
  }
  return (
    <ul className="mt-2 space-y-1">
      {flagged.map((f) => (
        <li key={f.name} className="flex justify-between text-sm">
          <span className="text-neutral">{f.name}</span>
          <span className="text-text">{f.note}</span>
        </li>
      ))}
    </ul>
  )
}

function PrimaryButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mt-4 flex h-12 w-full items-center justify-center rounded-2xl bg-gradient-to-br from-accent to-accent-2 text-base font-semibold text-bg accent-glow"
    >
      {children}
    </button>
  )
}

function SessionCard({
  session,
  label,
  onStart,
}: {
  session: Session
  label: string
  onStart: () => void
}) {
  return (
    <GlassCard>
      <div className="text-xs font-medium uppercase tracking-wide text-muted">{label}</div>
      <div className="mt-1 text-lg font-semibold text-text">{session.title}</div>
      <div className="mt-0.5 text-xs text-neutral">
        {fmtDuration(session.durationMin)}
        {session.intensity ? ` · ${session.intensity}` : ''}
      </div>
      {session.purpose ? <p className="mt-2 text-sm text-text">{session.purpose}</p> : null}
      <PrimaryButton onClick={onStart}>Start</PrimaryButton>
    </GlassCard>
  )
}

// The readiness decision area: maps status -> decision -> UI. Every path stays
// overridable (yellow downgrade is a choice; red keeps a manual override).
function ReadinessDecision({
  readiness,
  session,
  swappedSession,
  onStart,
}: {
  readiness: ReadinessResponse
  session: Session | null
  swappedSession: Session | null
  onStart: (session: Session) => void
}) {
  // yellow: offer a one-tap downgrade to the lighter session; keep planned too.
  const [downgraded, setDowngraded] = useState(false)
  // red: allow overriding back to the planned session.
  const [override, setOverride] = useState(false)

  const status = readiness.status

  return (
    <div className="space-y-3">
      <Hero
        label="Today's readiness"
        stat={STATUS_HEADLINE[status]}
        tone={STATUS_TONE[status]}
        aside={<StatusPill status={status} />}
        eyebrow={<FactorBreakdown readiness={readiness} />}
      />
      {readiness.professionalSupportNote ? (
        <div className="rounded-2xl border border-red/40 bg-red/10 p-3 text-sm text-text">
          You flagged concerning pain. It is worth checking in with a professional before loading
          it.
        </div>
      ) : null}

      <ActionRow
        onSession={
          session && !(status === 'red' && !override) ? () => onStart(session) : null
        }
      />

      {status === 'green' && session ? (
        <SessionCard session={session} label="Today" onStart={() => onStart(session)} />
      ) : null}

      {status === 'yellow' && session ? (
        <>
          {!downgraded ? (
            <GlassCard>
              <p className="text-sm text-text">
                You can run the full session, or take the lighter version today. Either is a good
                day.
              </p>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => onStart(session)}
                  className="h-12 flex-1 rounded-2xl bg-gradient-to-br from-accent to-accent-2 text-sm font-semibold text-bg"
                >
                  Full session
                </button>
                <button
                  type="button"
                  onClick={() => setDowngraded(true)}
                  className="h-12 flex-1 rounded-2xl border border-yellow/40 text-sm text-text"
                >
                  Take it lighter
                </button>
              </div>
            </GlassCard>
          ) : (
            <GlassCard className="ring-1 ring-yellow/30">
              <div className="text-xs font-medium uppercase tracking-wide text-yellow">
                Lighter version
              </div>
              <div className="mt-1 text-lg font-semibold text-text">
                {session.fallbackYellow?.title ?? session.title}
              </div>
              {session.fallbackYellow?.changes ? (
                <p className="mt-1 text-sm text-neutral">{session.fallbackYellow.changes}</p>
              ) : null}
              <PrimaryButton onClick={() => onStart(session)}>Start</PrimaryButton>
              <button
                type="button"
                onClick={() => setDowngraded(false)}
                className="mt-2 w-full text-center text-sm text-neutral underline underline-offset-2"
              >
                Back to full session
              </button>
            </GlassCard>
          )}
        </>
      ) : null}

      {status === 'red' && session ? (
        <>
          <GlassCard className="ring-1 ring-red/30">
            <div className="text-xs font-medium uppercase tracking-wide text-red">Recovery swap</div>
            <div className="mt-1 text-lg font-semibold text-text">
              {(swappedSession?.fallbackRed ?? session.fallbackRed)?.title ?? 'Easy movement'}
            </div>
            <p className="mt-1 text-sm text-neutral">
              Your check-in points to a recovery day. Backing off now protects the training you have
              already banked.
            </p>
            <PrimaryButton onClick={() => onStart(swappedSession ?? session)}>
              Start recovery
            </PrimaryButton>
          </GlassCard>
          {!override ? (
            <button
              type="button"
              onClick={() => setOverride(true)}
              className="w-full text-center text-sm text-neutral underline underline-offset-2"
            >
              I feel fine, keep the planned session
            </button>
          ) : (
            <SessionCard
              session={session}
              label="Planned session (your call)"
              onStart={() => onStart(session)}
            />
          )}
        </>
      ) : null}
    </div>
  )
}

// Shown when there is no baseline / no plan yet. Onboarding stays opt-in, but
// the home structure is already visible: a skeleton score dial and a ghost
// week strip sit behind the invite so the empty state looks like the app.
function EmptyState() {
  const navigate = useNavigate()
  const ghostDays = weekStripDays(null, '', new Set<string>())
  return (
    <div className="space-y-4 p-4 pb-28">
      <Hero
        label="Welcome"
        stat="Let's begin"
        eyebrow="Set up your plan to see today's session, readiness, and week status here."
      />
      <div className="flex w-full items-center gap-5 rounded-3xl p-5 opacity-70 glass">
        <TrainingScoreRing score={null} size={104} />
        <div className="min-w-0 flex-1">
          <div className="text-xs font-medium uppercase tracking-wide text-muted">
            Training score
          </div>
          <div className="mt-1 text-lg font-semibold leading-snug text-text">Not scored yet</div>
          <p className="mt-1 text-xs text-neutral">balance across your 9 domains</p>
        </div>
      </div>
      <div className="rounded-3xl p-5 opacity-70 glass">
        <div className="flex items-baseline justify-between">
          <span className="text-xs font-medium uppercase tracking-wide text-muted">This week</span>
          <span className="text-xs text-neutral">no plan yet</span>
        </div>
        <div className="mt-3">
          <WeekStrip days={ghostDays} />
        </div>
      </div>
      <GlassCard>
        <div className="text-lg font-semibold text-text">No plan yet</div>
        <p className="mt-1 text-sm text-neutral">
          A short setup builds your first week around your goals, schedule, and equipment. You can
          change any answer later.
        </p>
        <PrimaryButton onClick={() => navigate('/onboarding')}>Set up my plan</PrimaryButton>
      </GlassCard>
    </div>
  )
}

export function Today() {
  const navigate = useNavigate()
  const [today, setToday] = useState<TodayResponse | null>(null)
  const [baseline, setBaseline] = useState<Baseline | null>(null)
  const [scores, setScores] = useState<ScoreMap | null>(null)
  const [plan, setPlan] = useState<WeeklyPlan | null>(null)
  const [workouts, setWorkouts] = useState<WorkoutLog[] | null>(null)
  const [checkResult, setCheckResult] = useState<ReadinessResponse | null>(null)
  const [loading, setLoading] = useState(true)
  // Rest days never gate on the check-in; this opts into it by hand.
  const [showRestDayCheckIn, setShowRestDayCheckIn] = useState(false)

  useEffect(() => {
    let cancelled = false
    // A null today (no plan yet) is fine: it routes to the empty state below.
    // Score, plan, and workouts are decoration on top of the core flow; each
    // can 404 (no baseline / no plan) and falls back to a skeleton.
    Promise.all([
      api.get<TodayResponse>('/api/today').catch(() => null),
      api.get<Baseline>('/api/baseline').catch(() => null),
      api.get<ScoreMap>('/api/analytics/score').catch(() => null),
      api.get<WeeklyPlan>('/api/plans/current').catch(() => null),
      api.get<WorkoutLog[]>('/api/workouts').catch(() => null),
    ])
      .then(([t, b, s, p, w]) => {
        if (cancelled) return
        setToday(t)
        setBaseline(b)
        setScores(s)
        setPlan(p)
        setWorkouts(w)
        setLoading(false)
      })
      .catch(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  if (loading) return <div className="p-4 text-neutral">Loading today...</div>
  // No baseline yet: show the invite-to-onboarding empty state (with a setup
  // call-to-action) instead of a forced wizard or a misleading rest-day hero.
  // /api/today returns a valid payload even before onboarding, so the baseline
  // is what actually distinguishes a new user from a real rest day.
  if (!today || !baseline) return <EmptyState />

  const readiness: ReadinessResponse | ReadinessResult | null = checkResult ?? today.readiness
  const hasCheck = readiness !== null
  const recovery = (baseline?.recoveryProfile ?? {}) as Record<string, unknown>
  const isRestDay = !today.session || today.session.type === 'rest'

  // The readiness gate: on a training day the check-in comes first. On a rest
  // day the rest itself is the plan, so the check-in stays optional. The
  // headline score still shows above the form.
  if (!hasCheck && (!isRestDay || showRestDayCheckIn)) {
    return (
      <div className="space-y-4 p-4 pb-28">
        <TrainingScorePanel score={trainingScore(scores)} />
        <ReadinessCheckForm
          date={today.date}
          hrvAvailable={Boolean(recovery.hrvAvailable)}
          restingHrAvailable={Boolean(recovery.restingPulseAvailable)}
          onDone={(result) => setCheckResult(result)}
        />
        {isRestDay ? (
          <button
            type="button"
            onClick={() => setShowRestDayCheckIn(false)}
            className="mt-3 w-full text-center text-sm text-neutral underline underline-offset-2"
          >
            Back to your rest day
          </button>
        ) : null}
      </div>
    )
  }

  // swappedSession is only present on the fresh POST response.
  const swappedSession = checkResult?.swappedSession ?? null
  const decisionReadiness: ReadinessResponse | null = checkResult
    ? checkResult
    : readiness
      ? ({
          ...(readiness as ReadinessResult),
          date: today.date,
          decision: (readiness as ReadinessResult).decision ?? 'planned',
          swappedSession: null,
        } as ReadinessResponse)
      : null

  const inProgress = today.inProgressWorkout
  const score = trainingScore(scores)

  return (
    <div className="space-y-4 p-4 pb-28">
      <div className="flex items-baseline justify-between px-1">
        <h1 className="text-xl font-bold tracking-tight text-text">{fmtDate(today.date)}</h1>
      </div>

      {inProgress ? (
        <button
          type="button"
          onClick={() => navigate(`/workout/${inProgress.sessionId}`)}
          className="flex w-full items-center justify-between rounded-2xl p-4 text-left glass"
        >
          <div>
            <div className="text-xs text-muted">Unfinished session</div>
            <div className="mt-0.5 text-sm font-semibold text-text">Pick up where you left off</div>
          </div>
          <span className="text-accent">Resume ›</span>
        </button>
      ) : null}

      <TrainingScorePanel score={score} />

      {today.session && today.session.type !== 'rest' && decisionReadiness ? (
        <ReadinessDecision
          readiness={decisionReadiness}
          session={today.session}
          swappedSession={swappedSession}
          onStart={(session) => navigate(`/workout/${session.id}`)}
        />
      ) : (
        <>
          <Hero
            label="Today"
            stat="Rest day"
            eyebrow="Recovery, on purpose. This is part of the plan."
          />
          <ActionRow onSession={null} />
          {!hasCheck ? (
            <GlassCard>
              <p className="text-sm text-neutral">
                Rest days do not need a check-in, but you can log one if you want to.
              </p>
              <button
                type="button"
                onClick={() => setShowRestDayCheckIn(true)}
                className="mt-2 text-sm text-accent underline underline-offset-2"
              >
                Log a check-in anyway (optional)
              </button>
            </GlassCard>
          ) : null}
        </>
      )}

      <WeekGlanceCard
        plan={plan}
        todayIso={today.date}
        workouts={workouts}
        done={today.weekStatus.done}
        planned={today.weekStatus.planned}
      />

      <div className="grid grid-cols-2 gap-3">
        <StatTile
          label="This week"
          value={`${today.weekStatus.done}/${today.weekStatus.planned}`}
          hint="sessions done"
        />
        <StatTile
          label="Streak"
          value={`${today.streak.current}d`}
          hint={today.streak.current > 0 ? 'keep the chain going' : 'start one today'}
          accent={today.streak.current > 0}
        />
      </div>
    </div>
  )
}

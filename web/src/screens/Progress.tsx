import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import type {
  AllTimeStats,
  MuscleVolume,
  Pr,
  Prs,
  ScoreMap,
  Trends,
  WeeklyPlan,
  WeeklyReview,
  WorkoutLog,
} from '../lib/types'
import { ReviewPanel } from '../components/ReviewPanel'
import { RadarChart } from '../components/RadarChart'
import { StackedBarChart, LineChart, BarList } from '../components/TrendChart'
import { GlassCard } from '../components/GlassCard'
import { StatTile } from '../components/StatTile'
import {
  DOMAIN_LABELS,
  DOMAIN_ORDER,
  GHOST_MUSCLES,
  fmtPrValue,
  levelBand,
  readoutFor,
} from '../lib/progressUi'

type Segment = 'review' | 'score' | 'trends' | 'prs' | 'history'

const SEGMENTS: Array<{ key: Segment; label: string }> = [
  { key: 'review', label: 'Review' },
  { key: 'score', label: 'Score' },
  { key: 'trends', label: 'Trends' },
  { key: 'prs', label: 'PRs & Stats' },
  { key: 'history', label: 'History' },
]

function SegmentedControl({
  value,
  onChange,
}: {
  value: Segment
  onChange: (s: Segment) => void
}) {
  return (
    <div className="flex gap-1 overflow-x-auto rounded-full p-1 glass">
      {SEGMENTS.map((s) => (
        <button
          key={s.key}
          type="button"
          onClick={() => onChange(s.key)}
          className={`h-10 shrink-0 rounded-full px-4 text-xs font-semibold transition-colors ${
            value === s.key
              ? 'bg-gradient-to-br from-accent to-accent-2 text-bg'
              : 'text-neutral'
          }`}
        >
          {s.label}
        </button>
      ))}
    </div>
  )
}

// A quiet caption used inside skeleton frames. Never shame copy, just a hint
// at what fills the space.
function GhostNote({ children }: { children: string }) {
  return <p className="mt-3 text-center text-xs text-muted">{children}</p>
}

// ---------------------------------------------------------------------------
// Score
// ---------------------------------------------------------------------------

const READOUT_STYLE: Record<string, string> = {
  lagging: 'text-yellow border-yellow/30',
  emphasize: 'text-accent-2 border-accent-2/30',
  protect: 'text-green border-green/30',
}

const READOUT_TEXT: Record<string, string> = {
  lagging: 'lagging',
  emphasize: 'emphasize',
  protect: 'protect',
}

function ScoreSegment() {
  // null = loading; {} = no baseline / error. Both render the skeleton, so
  // the radar frame is on screen from the first paint.
  const [scores, setScores] = useState<ScoreMap | null>(null)
  const [selected, setSelected] = useState<string | null>(null)

  useEffect(() => {
    api
      .get<ScoreMap>('/api/analytics/score')
      .then(setScores)
      .catch(() => setScores({}))
  }, [])

  const hasScores = scores !== null && Object.keys(scores).length > 0

  // Stable order: the nine known domains first, then anything extra the API
  // sends. With no data every domain renders at 0.
  const extraKeys = hasScores
    ? Object.keys(scores).filter((k) => !(DOMAIN_ORDER as readonly string[]).includes(k))
    : []
  const domainKeys = [...DOMAIN_ORDER, ...extraKeys]

  const axes = domainKeys.map((key) => ({
    key,
    label: DOMAIN_LABELS[key] ?? key,
    value: hasScores ? (scores[key]?.score ?? 0) : 0,
  }))

  const detail = hasScores && selected ? scores[selected] : null

  return (
    <div className="space-y-3">
      <GlassCard raised>
        <div className="text-sm font-semibold text-text">Domain balance</div>
        <p className="text-xs text-neutral">Nine domains, scored 0 to 5.</p>
        <div className="mt-2">
          <RadarChart
            axes={axes}
            ghost={!hasScores}
            onSelect={hasScores ? setSelected : undefined}
            selectedKey={selected}
          />
        </div>
        {!hasScores ? <GhostNote>fills in after onboarding and your first logs</GhostNote> : null}
      </GlassCard>

      <GlassCard>
        <div className="text-sm font-semibold text-text">Per domain</div>
        <div className="mt-3 space-y-3">
          {domainKeys.map((key) => {
            const score = hasScores ? scores[key] : undefined
            const value = score?.score ?? 0
            const ro = score ? readoutFor(score) : null
            const active = selected === key
            return (
              <button
                key={key}
                type="button"
                onClick={hasScores ? () => setSelected(active ? null : key) : undefined}
                className={`block w-full rounded-xl px-2 py-1.5 text-left transition-colors ${
                  active ? 'bg-white/5' : ''
                }`}
              >
                <div className="flex items-baseline justify-between">
                  <span className={`text-sm font-medium ${score ? 'text-text' : 'text-muted'}`}>
                    {DOMAIN_LABELS[key] ?? key}
                  </span>
                  <span className="text-xs text-neutral">
                    {levelBand(value)}
                    <span className="ml-2 tabular-nums text-text">{value.toFixed(1)}</span>
                    <span className="text-muted">/5</span>
                  </span>
                </div>
                <div
                  className={`mt-1.5 h-1.5 overflow-hidden rounded-full ${
                    score ? 'bg-white/5' : 'border border-dashed border-accent-2/20'
                  }`}
                >
                  {value > 0 ? (
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-accent-2 to-accent"
                      style={{ width: `${(value / 5) * 100}%` }}
                    />
                  ) : null}
                </div>
                <div className="mt-1.5">
                  {ro ? (
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${READOUT_STYLE[ro]}`}
                    >
                      {READOUT_TEXT[ro]}
                    </span>
                  ) : (
                    <span className="rounded-full border border-dashed border-accent-2/20 px-2 py-0.5 text-[10px] uppercase tracking-wide text-muted">
                      no data yet
                    </span>
                  )}
                </div>
              </button>
            )
          })}
        </div>
        {!hasScores ? <GhostNote>each bar fills as evidence lands in that domain</GhostNote> : null}
      </GlassCard>

      {detail && selected ? (
        <GlassCard>
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-text">
              {DOMAIN_LABELS[selected] ?? selected}
            </span>
            <span className="text-xs text-neutral">{levelBand(detail.score)}</span>
          </div>
          <p className="mt-1 text-xs text-neutral">
            Score {detail.score.toFixed(1)} (baseline {detail.base.toFixed(1)})
          </p>
          <p className="mt-2 text-sm text-text">
            {readoutFor(detail) === 'lagging'
              ? 'Recent exposure here has been light, so the score sits under its baseline. A good place to add a session when capacity allows.'
              : readoutFor(detail) === 'protect'
                ? 'Well supported by recent evidence; protect the current dose.'
                : 'A candidate to emphasize a bit more if capacity allows.'}
          </p>
          {detail.evidence.length > 0 ? (
            <ul className="mt-2 list-disc space-y-0.5 pl-4 text-xs text-neutral">
              {detail.evidence.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-xs text-neutral">No recent evidence logged for this domain.</p>
          )}
        </GlassCard>
      ) : null}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Trends
// ---------------------------------------------------------------------------

const LOAD_SERIES = [
  { label: 'strength', color: '#00df81' }, // Caribbean Green
  { label: 'cardio', color: '#2cc295' }, // Mountain Meadow
  { label: 'skill', color: '#17876d' }, // Frog
  { label: 'other', color: '#aacbc4' }, // Pistachio
]

function TrendsSegment() {
  // null = loading; [] = error. Both render the empty chart frames.
  const [trends, setTrends] = useState<Trends | null>(null)
  const [volume, setVolume] = useState<MuscleVolume | null>(null)

  useEffect(() => {
    api
      .get<Trends>('/api/analytics/trends?weeks=8')
      .then(setTrends)
      .catch(() => setTrends([]))
    api
      .get<MuscleVolume>('/api/analytics/muscle-volume')
      .then(setVolume)
      .catch(() => setVolume({}))
  }, [])

  const weeks = trends ?? []
  const weekIds = weeks.map((t) => t.weekId)
  const values: Record<string, number[]> = {
    strength: weeks.map((t) => t.strength),
    cardio: weeks.map((t) => t.cardio),
    skill: weeks.map((t) => t.skill),
    other: weeks.map((t) => t.other),
  }
  const weekLabels =
    weekIds.length > 0 ? weekIds.map((wid) => wid.slice(5)) : Array.from({ length: 8 }, () => '')
  const readinessValues: Array<number | null> =
    weeks.length > 0 ? weeks.map((t) => t.readinessAvg ?? null) : Array.from({ length: 8 }, () => null)
  const bodyweightValues: Array<number | null> =
    weeks.length > 0 ? weeks.map((t) => t.bodyweightKg ?? null) : Array.from({ length: 8 }, () => null)

  const volumeEntries = Object.entries(volume ?? {}).sort((a, b) => b[1] - a[1])
  const hasVolume = volumeEntries.length > 0
  const volumeItems = hasVolume
    ? volumeEntries.map(([label, count]) => ({ label, value: count }))
    : GHOST_MUSCLES.map((label) => ({ label, value: 0 }))

  return (
    <div className="space-y-3">
      <GlassCard>
        <div className="text-sm font-semibold text-text">Load mix</div>
        <p className="text-xs text-neutral">Minutes per week by session type.</p>
        <div className="mt-2">
          <StackedBarChart weekIds={weekIds} values={values} series={LOAD_SERIES} />
        </div>
      </GlassCard>

      <GlassCard>
        <div className="text-sm font-semibold text-text">Readiness</div>
        <p className="text-xs text-neutral">Weekly average check-in score; lower means fresher.</p>
        <div className="mt-2">
          <LineChart values={readinessValues} labels={weekLabels} color="#facc15" />
        </div>
      </GlassCard>

      <GlassCard>
        <div className="text-sm font-semibold text-text">Bodyweight</div>
        <p className="text-xs text-neutral">Weekly average, kg.</p>
        <div className="mt-2">
          <LineChart values={bodyweightValues} labels={weekLabels} color="#00df81" unit="kg" />
        </div>
      </GlassCard>

      <GlassCard>
        <div className="text-sm font-semibold text-text">Muscle volume</div>
        <p className="text-xs text-neutral">Hard sets per muscle group, this week.</p>
        <div className="mt-3">
          <BarList items={volumeItems} ghost={!hasVolume} />
        </div>
        {!hasVolume ? <GhostNote>log strength sets to fill these bars</GhostNote> : null}
      </GlassCard>
    </div>
  )
}

// ---------------------------------------------------------------------------
// PRs & Stats
// ---------------------------------------------------------------------------

const PR_BADGE: Record<Pr['kind'], string> = {
  lift: 'bg-accent/15 text-accent',
  pace: 'bg-yellow/15 text-yellow',
  skill: 'bg-accent-2/15 text-accent-2',
}

const GHOST_PR_KINDS: Array<Pr['kind']> = ['lift', 'pace', 'skill']

function PrsAndStatsSegment() {
  // null = loading; errors resolve to zeros so the grids always render.
  const [prs, setPrs] = useState<Prs | null>(null)
  const [stats, setStats] = useState<AllTimeStats | null>(null)

  useEffect(() => {
    Promise.all([api.get<Prs>('/api/analytics/prs'), api.get<WorkoutLog[]>('/api/workouts')])
      .then(([prList, workouts]) => {
        setPrs(prList)
        const totalMinutes = workouts.reduce((sum, w) => sum + (w.minutes ?? 0), 0)
        const totalRunKm = workouts.reduce(
          (sum, w) => sum + (w.runSummary?.distanceKm ?? 0),
          0,
        )
        setStats({
          workouts: workouts.length,
          hours: Math.round((totalMinutes / 60) * 100) / 100,
          runKm: Math.round(totalRunKm * 100) / 100,
        })
      })
      .catch(() => {
        setPrs([])
        setStats({ workouts: 0, hours: 0, runKm: 0 })
      })
  }, [])

  const s = stats ?? { workouts: 0, hours: 0, runKm: 0 }
  const prList = prs ?? []

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2">
        <StatTile label="Workouts" value={s.workouts} accent />
        <StatTile label="Hours" value={s.hours} accent />
        <StatTile label="Run km" value={s.runKm} accent />
      </div>

      <GlassCard>
        <div className="text-sm font-semibold text-text">Personal records</div>
        {prList.length === 0 ? (
          <div className="mt-3 space-y-2">
            {GHOST_PR_KINDS.map((kind) => (
              <div
                key={kind}
                className="flex items-center gap-3 rounded-xl border border-dashed border-accent-2/20 px-3 py-2.5"
              >
                <span className="rounded-full bg-white/5 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted">
                  {kind}
                </span>
                <span className="h-2 flex-1 rounded-full bg-white/5" />
                <span className="text-xs tabular-nums text-muted">0</span>
              </div>
            ))}
            <GhostNote>log a session to set your first PR</GhostNote>
          </div>
        ) : (
          <ul className="mt-3 space-y-2">
            {prList
              .slice()
              .reverse()
              .map((pr, i) => (
                <li
                  key={`${pr.kind}-${pr.label}-${i}`}
                  className="flex items-center gap-3 rounded-xl bg-white/5 px-3 py-2.5"
                >
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${PR_BADGE[pr.kind]}`}
                  >
                    {pr.kind}
                  </span>
                  <span className="flex-1 truncate text-sm capitalize text-text">
                    {pr.label.replace(/-/g, ' ')}
                  </span>
                  <span className="text-right text-xs text-neutral">
                    <span className="block font-semibold tabular-nums text-text">
                      {fmtPrValue(pr.kind, pr.value)}
                    </span>
                    {pr.date ? <span className="text-muted">{pr.date}</span> : null}
                  </span>
                </li>
              ))}
          </ul>
        )}
      </GlassCard>
    </div>
  )
}

// ---------------------------------------------------------------------------
// History
// ---------------------------------------------------------------------------

interface HistoryEntry {
  kind: 'workout' | 'readiness'
  date?: string
  [key: string]: unknown
}

function HistorySegment() {
  // null = loading; errors resolve to [] so the ghost rows render.
  const [entries, setEntries] = useState<HistoryEntry[] | null>(null)

  useEffect(() => {
    api
      .get<HistoryEntry[]>('/api/history?limit=50')
      .then(setEntries)
      .catch(() => setEntries([]))
  }, [])

  const list = entries ?? []

  if (list.length === 0) {
    return (
      <div className="space-y-2">
        {['Workout', 'Readiness check'].map((label) => (
          <div
            key={label}
            className="rounded-2xl border border-dashed border-accent-2/20 p-4"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-muted">{label}</span>
              <span className="h-2 w-16 rounded-full bg-white/5" />
            </div>
            <div className="mt-2 h-2 w-2/3 rounded-full bg-white/5" />
          </div>
        ))}
        <GhostNote>your sessions and readiness checks land here as you log them</GhostNote>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      {list.map((e, i) => (
        <div key={`${e.kind}-${e.date}-${i}`} className="rounded-2xl p-4 glass">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-text">
              {e.kind === 'workout' ? String(e.sessionType ?? 'Workout') : 'Readiness check'}
            </span>
            <span className="text-xs text-neutral">{e.date}</span>
          </div>
          {e.kind === 'workout' ? (
            <p className="mt-1 text-xs text-neutral">
              {String(e.completion ?? '')} {e.rpe ? `· RPE ${e.rpe}` : ''}
            </p>
          ) : (
            <p className="mt-1 text-xs text-neutral">{String(e.status ?? '')}</p>
          )}
        </div>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Review
// ---------------------------------------------------------------------------

// What the weekly review will contain, sketched as ghost rows so an empty
// week still shows the shape of the report.
function ReviewSkeleton() {
  const pvaGhost = ['Planned', 'Logged', 'Full', 'Partial']
  return (
    <div className="space-y-3">
      <div className="rounded-2xl border border-dashed border-accent-2/20 p-4">
        <div className="text-sm font-medium text-muted">Planned vs actual</div>
        <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
          {pvaGhost.map((label) => (
            <div key={label} className="flex items-center gap-2 text-muted">
              {label} <span className="h-2 w-8 rounded-full bg-white/5" />
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-dashed border-accent-2/20 p-4">
        <div className="text-sm font-medium text-muted">Adherence</div>
        <div className="mt-2 space-y-2">
          <div className="h-2 w-3/4 rounded-full bg-white/5" />
          <div className="h-2 w-1/2 rounded-full bg-white/5" />
        </div>
      </div>

      <div className="rounded-2xl border border-dashed border-accent-2/20 p-4">
        <div className="text-sm font-medium text-muted">Suggested adjustment</div>
        <div className="mt-2 h-2 w-5/6 rounded-full bg-white/5" />
        <div className="mt-2 flex gap-2">
          {['Accept', 'Edit', 'Reject'].map((label) => (
            <span
              key={label}
              className="flex h-10 flex-1 items-center justify-center rounded-2xl border border-dashed border-accent-2/20 text-xs text-muted"
            >
              {label}
            </span>
          ))}
        </div>
      </div>

      <GhostNote>the weekly review builds itself from your plan and logs</GhostNote>
    </div>
  )
}

function ReviewSegment() {
  const [wid, setWid] = useState<string | null>(null)
  const [review, setReview] = useState<WeeklyReview | null>(null)
  const [loading, setLoading] = useState(true)

  function load() {
    setLoading(true)
    api
      .get<WeeklyPlan>('/api/plans/current')
      .then((plan) => {
        setWid(plan.weekId)
        return api.get<WeeklyReview>(`/api/reviews/${plan.weekId}`)
      })
      .then(setReview)
      .catch(() => {
        // No plan or no baseline yet: the skeleton takes over below.
        setReview(null)
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
  }, [])

  if (!loading && review && wid) {
    return <ReviewPanel wid={wid} review={review} onDecided={load} />
  }
  return <ReviewSkeleton />
}

// ---------------------------------------------------------------------------

export function Progress() {
  const [segment, setSegment] = useState<Segment>('review')

  return (
    <div className="space-y-4 p-4 pb-28">
      <h1 className="px-1 text-xl font-bold tracking-tight text-text">Progress</h1>
      <SegmentedControl value={segment} onChange={setSegment} />

      {segment === 'review' ? <ReviewSegment /> : null}
      {segment === 'score' ? <ScoreSegment /> : null}
      {segment === 'trends' ? <TrendsSegment /> : null}
      {segment === 'prs' ? <PrsAndStatsSegment /> : null}
      {segment === 'history' ? <HistorySegment /> : null}
    </div>
  )
}

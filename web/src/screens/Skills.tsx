import { useEffect, useState } from 'react'
import { api, ApiError } from '../lib/api'
import type {
  Baseline,
  SkillNode,
  SkillProfile,
  SkillTree,
  SkillTreeMap,
  SkillWorkItem,
  WorkoutLog,
} from '../lib/types'
import { SkillTreeView } from '../components/SkillTreeView'

// Best logged result (holdSeconds or reps, whichever the log carries) for one
// exercise id across all skillWork entries in the given logs. Mirrors
// api/review.py _best_skill_result() so the "ready to advance" check matches
// what the backend's own suggestion rule will compute.
function bestResultFor(workouts: WorkoutLog[], exerciseId: string): number | null {
  let best: number | null = null
  for (const log of workouts) {
    for (const drill of log.skillWork ?? []) {
      if (drill.exerciseId !== exerciseId) continue
      const value = drill.holdSeconds ?? drill.reps
      if (value === null || value === undefined) continue
      if (best === null || value > best) best = value
    }
  }
  return best
}

function levelLabel(percent: number): string {
  if (percent >= 100) return 'Complete'
  if (percent >= 60) return 'Advanced'
  if (percent >= 30) return 'Developing'
  return 'Foundation'
}

const RING_SIZE = 44
const RING_STROKE = 4
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2
const RING_CIRC = 2 * Math.PI * RING_RADIUS

// A small percent-complete ring shown next to each skill's level badge.
function PercentRing({ percent }: { percent: number }) {
  const clamped = Math.max(0, Math.min(100, percent))
  const offset = RING_CIRC * (1 - clamped / 100)
  return (
    <span className="relative inline-flex h-11 w-11 shrink-0 items-center justify-center">
      <svg width={RING_SIZE} height={RING_SIZE} viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`} aria-hidden>
        <circle
          cx={RING_SIZE / 2}
          cy={RING_SIZE / 2}
          r={RING_RADIUS}
          fill="none"
          stroke="currentColor"
          className="text-white/10"
          strokeWidth={RING_STROKE}
        />
        <circle
          cx={RING_SIZE / 2}
          cy={RING_SIZE / 2}
          r={RING_RADIUS}
          fill="none"
          stroke="currentColor"
          className="text-accent"
          strokeWidth={RING_STROKE}
          strokeLinecap="round"
          strokeDasharray={RING_CIRC}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${RING_SIZE / 2} ${RING_SIZE / 2})`}
        />
      </svg>
      <span className="absolute text-[10px] font-semibold text-text">{clamped}%</span>
    </span>
  )
}

// ISO week id matching api/store.py week_id() ("YYYY-Www", Monday-anchored),
// so a skill-exposure log lands in the same week bucket the backend's own
// trends/streak analytics use.
function isoWeekId(date: Date): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  const dayNum = (d.getUTCDay() + 6) % 7 // Monday = 0
  d.setUTCDate(d.getUTCDate() - dayNum + 3) // nearest Thursday
  const isoYear = d.getUTCFullYear()
  const jan4 = new Date(Date.UTC(isoYear, 0, 4))
  const week = 1 + Math.round(((d.getTime() - jan4.getTime()) / 86400000 - 3 + ((jan4.getUTCDay() + 6) % 7)) / 7)
  return `${isoYear}-W${String(week).padStart(2, '0')}`
}

// Library display order, easiest progression first (curriculum order, not
// alphabetical): the pull-up line and floor skills before the straight-arm
// lever work and the pressing/combination skills.
const LIBRARY_ORDER = [
  'pull-up-line',
  'l-sit',
  'pistol-squat',
  'handstand',
  'front-lever',
  'back-lever',
  'handstand-push-up',
  'muscle-up',
]

function libraryRank(skillId: string): number {
  const idx = LIBRARY_ORDER.indexOf(skillId)
  return idx === -1 ? LIBRARY_ORDER.length : idx
}

export function Skills() {
  const [baseline, setBaseline] = useState<Baseline | null>(null)
  const [skills, setSkills] = useState<SkillTreeMap>({})
  const [workouts, setWorkouts] = useState<WorkoutLog[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [openSkillId, setOpenSkillId] = useState<string | null>(null)
  const [openLibraryId, setOpenLibraryId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  function reload() {
    setLoading(true)
    setError(null)
    // No baseline (404) is a supported state: the library must still browse.
    const baselineReq = api.get<Baseline>('/api/baseline').catch((err: unknown) => {
      if (err instanceof ApiError && err.status === 404) return null
      throw err
    })
    // Workouts only feed "best logged result"; if they fail, browse anyway.
    const workoutsReq = api.get<WorkoutLog[]>('/api/workouts').catch(() => [] as WorkoutLog[])
    Promise.all([baselineReq, api.get<SkillTreeMap>('/api/content/skills'), workoutsReq])
      .then(([b, s, w]) => {
        setBaseline(b)
        setSkills(s)
        setWorkouts(w)
        setLoading(false)
      })
      .catch((err) => {
        setError(err instanceof ApiError ? err.message : 'Could not load skills.')
        setLoading(false)
      })
  }

  useEffect(() => {
    reload()
  }, [])

  const profiles = baseline?.skillProfiles ?? []
  const trackedIds = new Set(profiles.map((p) => p.skillId))
  const libraryTrees = Object.values(skills).sort(
    (a, b) => libraryRank(a.skillId) - libraryRank(b.skillId) || a.name.localeCompare(b.name),
  )

  async function logExposure(skillId: string, node: SkillNode) {
    const drill = node.drills?.current ?? node.drills?.regression ?? node.drills?.progression
    if (!drill) return
    const today = new Date().toISOString().slice(0, 10)
    const skillWork: SkillWorkItem[] = [
      { exerciseId: drill.exerciseId, holdSeconds: null, reps: null },
    ]
    const value = window.prompt(
      `Log a result for ${drill.exerciseId} (${node.exitCriterion?.metric === 'holdSeconds' ? 'seconds held' : 'reps'})`,
    )
    if (value === null) return
    const numeric = Number(value)
    if (Number.isNaN(numeric)) return
    if (node.exitCriterion?.metric === 'holdSeconds' && drill.exerciseId === node.exitCriterion.exerciseId) {
      skillWork[0].holdSeconds = numeric
    } else {
      skillWork[0].reps = numeric
    }
    // Also record against the exit-criterion exercise directly if the drill
    // performed differs from it, so "best logged result" can catch up.
    if (node.exitCriterion && node.exitCriterion.exerciseId !== drill.exerciseId) {
      skillWork.push({
        exerciseId: node.exitCriterion.exerciseId,
        holdSeconds: node.exitCriterion.metric === 'holdSeconds' ? numeric : null,
        reps: node.exitCriterion.metric === 'holdSeconds' ? null : numeric,
      })
    }

    setBusy(true)
    try {
      await api.post('/api/workouts', {
        sessionId: `skill-${skillId}-${today}`,
        weekId: isoWeekId(new Date()),
        sessionType: 'skill',
        date: today,
        completion: 'full',
        rpe: 5,
        skillWork,
      })
      reload()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not log exposure.')
    } finally {
      setBusy(false)
    }
  }

  async function advance(skillId: string, toNodeId: string) {
    setBusy(true)
    try {
      const nextProfiles = profiles.map((p) =>
        p.skillId === skillId ? { ...p, currentNodeId: toNodeId } : p,
      )
      await api.patch('/api/baseline', { skillProfiles: nextProfiles })
      reload()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not advance the skill.')
    } finally {
      setBusy(false)
    }
  }

  async function trackSkill(tree: SkillTree) {
    const firstNode = tree.nodes?.[0]
    if (!firstNode || baseline === null) return
    setBusy(true)
    try {
      const newProfile: SkillProfile = {
        skillId: tree.skillId,
        currentNodeId: firstNode.id,
        priority: 'secondary',
        weeklyFrequency: 2,
        jointFlags: [],
        bestNotes: '',
        limiter: null,
      }
      await api.patch('/api/baseline', { skillProfiles: [...profiles, newProfile] })
      reload()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not track the skill.')
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <div className="p-4 text-neutral">Loading skills...</div>

  return (
    <div className="space-y-3 p-4 pb-28">
      <h1 className="px-1 text-xl font-bold tracking-tight text-text">Skills</h1>

      {error ? (
        <div className="rounded-2xl p-4 glass">
          <p className="text-sm text-red">{error}</p>
        </div>
      ) : null}

      {profiles.length > 0 ? (
        <>
          <h2 className="px-1 pt-1 text-xs font-semibold uppercase tracking-widest text-neutral">
            Your skills
          </h2>

          {profiles.map((profile) => {
            const tree = skills[profile.skillId]
            if (!tree) return null
            const nodes = tree.nodes ?? []
            const currentIndex = nodes.findIndex((n) => n.id === profile.currentNodeId)
            const doneCount = currentIndex >= 0 ? currentIndex : 0
            const percent = nodes.length > 0 ? Math.round((doneCount / nodes.length) * 100) : 0
            const currentNode = currentIndex >= 0 ? nodes[currentIndex] : null
            const exitMetric = currentNode?.exitCriterion
            const best = exitMetric ? bestResultFor(workouts, exitMetric.exerciseId) : null
            const readyToAdvance = Boolean(
              exitMetric && best !== null && best >= exitMetric.value,
            )
            const isOpen = openSkillId === profile.skillId

            return (
              <div key={profile.skillId} className="rounded-3xl p-4 glass">
                <button
                  type="button"
                  onClick={() => setOpenSkillId(isOpen ? null : profile.skillId)}
                  className="flex min-h-12 w-full items-center justify-between gap-3 text-left"
                >
                  <div className="flex items-center gap-3">
                    <PercentRing percent={percent} />
                    <div>
                      <div className="text-base font-semibold text-text">{tree.name}</div>
                      <div className="mt-0.5 text-xs text-neutral">
                        {levelLabel(percent)} · {doneCount}/{nodes.length} steps
                      </div>
                    </div>
                  </div>
                  <span className="text-neutral">{isOpen ? '▾' : '›'}</span>
                </button>

                {isOpen ? (
                  <div className="mt-3">
                    <SkillTreeView
                      tree={tree}
                      currentNodeId={profile.currentNodeId}
                      bestResult={(exerciseId) => bestResultFor(workouts, exerciseId)}
                      onLogExposure={(node) => logExposure(profile.skillId, node)}
                      readyToAdvance={readyToAdvance}
                      onAdvance={() => {
                        if (!currentNode) return
                        const idx = nodes.findIndex((n) => n.id === currentNode.id)
                        const toNodeId = idx + 1 < nodes.length ? nodes[idx + 1].id : currentNode.id
                        advance(profile.skillId, toNodeId)
                      }}
                    />
                  </div>
                ) : null}
              </div>
            )
          })}
        </>
      ) : null}

      <h2 className="px-1 pt-2 text-xs font-semibold uppercase tracking-widest text-neutral">
        Skill library
      </h2>
      {baseline === null ? (
        <p className="px-1 text-xs text-neutral">
          Browse every progression freely. Set up your plan to start tracking skills.
        </p>
      ) : null}

      {libraryTrees.length === 0 && !error ? (
        <div className="rounded-2xl p-4 glass">
          <p className="text-sm text-neutral">The skill library is empty.</p>
        </div>
      ) : null}

      {libraryTrees.map((tree) => {
        const nodes = tree.nodes ?? []
        const tracked = trackedIds.has(tree.skillId)
        const profile = tracked ? profiles.find((p) => p.skillId === tree.skillId) : undefined
        const isOpen = openLibraryId === tree.skillId
        const jointHint =
          tree.jointLoad && tree.jointLoad.length > 0 ? tree.jointLoad.join(', ') : 'low joint load'

        return (
          <div
            key={tree.skillId}
            className={`rounded-3xl p-4 ${tracked ? 'glass-raised' : 'glass'}`}
          >
            <button
              type="button"
              onClick={() => setOpenLibraryId(isOpen ? null : tree.skillId)}
              className="flex min-h-12 w-full items-center justify-between gap-3 text-left"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-base font-semibold text-text">{tree.name}</span>
                  {tracked ? (
                    <span className="rounded-full border border-accent/40 bg-accent/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-accent">
                      Tracked
                    </span>
                  ) : null}
                </div>
                <div className="mt-0.5 text-xs text-neutral">
                  {nodes.length} progression steps · loads {jointHint}
                </div>
              </div>
              <span className="text-neutral">{isOpen ? '▾' : '›'}</span>
            </button>

            {isOpen ? (
              <div className="mt-3 space-y-3">
                {tracked ? (
                  <SkillTreeView
                    tree={tree}
                    currentNodeId={profile?.currentNodeId}
                    bestResult={(exerciseId) => bestResultFor(workouts, exerciseId)}
                  />
                ) : (
                  <SkillTreeView tree={tree} mode="preview" />
                )}

                {!tracked ? (
                  baseline !== null ? (
                    <button
                      type="button"
                      onClick={() => trackSkill(tree)}
                      disabled={busy}
                      className="flex h-12 w-full items-center justify-center rounded-2xl bg-gradient-to-br from-accent to-accent-2 text-sm font-semibold text-bg accent-glow disabled:opacity-60"
                    >
                      Track this skill
                    </button>
                  ) : (
                    <p className="text-xs text-neutral">
                      Set up your plan to track this skill. Every step above is open to browse.
                    </p>
                  )
                ) : null}
              </div>
            ) : null}
          </div>
        )
      })}

      {busy ? <p className="text-xs text-neutral">Saving...</p> : null}
    </div>
  )
}

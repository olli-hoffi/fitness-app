// Pure helpers for the Today home screen: the headline training score and
// the week-at-a-glance strip cells. Kept out of the screen component so the
// math is unit-testable.

import type { ScoreMap, Session, WorkoutLog } from './types'

/**
 * Headline training score, 0..100: the mean of the domain scores (each 0..5)
 * from GET /api/analytics/score, rescaled to a percentage. Null when there is
 * no score data yet (no baseline, empty map, or a failed fetch).
 */
export function trainingScore(scores: ScoreMap | null): number | null {
  if (!scores) return null
  const values = Object.values(scores)
    .map((d) => d.score)
    .filter((v) => typeof v === 'number' && Number.isFinite(v))
  if (values.length === 0) return null
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length
  return Math.round((mean / 5) * 100)
}

// Session-type family for the week strip's colored dot.
export type SessionKind = 'strength' | 'run' | 'skill' | 'mobility' | 'rest' | 'other'

/** Collapse the planner's session types into the strip's five families. */
export function sessionKind(type: string): SessionKind {
  if (type === 'rest') return 'rest'
  if (type === 'strength') return 'strength'
  if (type.startsWith('run')) return 'run'
  if (type === 'skill') return 'skill'
  if (type === 'mobility' || type === 'recovery') return 'mobility'
  return 'other'
}

// One cell of the 7-day strip. `date`/`kind` are null on ghost cells (no plan).
export type DayState = 'done' | 'today' | 'planned' | 'rest' | 'empty'

export interface WeekStripDay {
  date: string | null
  letter: string
  kind: SessionKind | null
  state: DayState
  isToday: boolean
  title: string | null
}

// Mon..Sun letters, matching the plan's Monday week start.
const WEEK_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const

function letterFor(iso: string, fallbackIndex: number): string {
  const day = new Date(`${iso}T00:00:00`).getDay()
  if (Number.isNaN(day)) return WEEK_LETTERS[fallbackIndex]
  // JS Sunday=0; shift so Monday=0.
  return WEEK_LETTERS[(day + 6) % 7]
}

/** Session ids that have a finished (not in-progress) workout log. */
export function loggedSessionIds(workouts: WorkoutLog[] | null): Set<string> {
  const ids = new Set<string>()
  for (const w of workouts ?? []) {
    if (!w.inProgress && w.sessionId) ids.add(w.sessionId)
  }
  return ids
}

/**
 * Build the 7 cells of the week strip from the current plan's sessions
 * (Mon..Sun). With no plan, returns 7 ghost cells so the structure still
 * renders. `logged` marks sessions with a finished workout log as done.
 */
export function weekStripDays(
  sessions: Session[] | null,
  todayIso: string,
  logged: Set<string>,
): WeekStripDay[] {
  if (!sessions || sessions.length === 0) {
    return WEEK_LETTERS.map((letter) => ({
      date: null,
      letter,
      kind: null,
      state: 'empty',
      isToday: false,
      title: null,
    }))
  }

  const ordered = [...sessions].sort((a, b) => a.date.localeCompare(b.date)).slice(0, 7)
  return ordered.map((session, i) => {
    const kind = sessionKind(session.type)
    const isToday = session.date === todayIso
    let state: DayState
    if (kind === 'rest') state = 'rest'
    else if (logged.has(session.id)) state = 'done'
    else if (isToday) state = 'today'
    else state = 'planned'
    return {
      date: session.date,
      letter: letterFor(session.date, i),
      kind,
      state,
      isToday,
      title: session.title,
    }
  })
}

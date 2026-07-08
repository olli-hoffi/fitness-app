// Pure helpers for the Plan (week) screen: the periodization roadmap
// segments, the week-summary math, the day-card work preview, and the ISO
// week id used to generate a first plan. Kept out of the screen component so
// the math is unit-testable.

import { fmtPace } from './format'
import type { Session } from './types'

// One segment of the mesocycle roadmap: consecutive weeks of the same block
// type collapsed into a single labeled bar (e.g. ["base","base","build",
// "deload"] becomes Base x2, Build x1, Deload x1).
export interface BlockSegment {
  type: string
  // 1-based mesocycle week where this segment starts.
  startWeek: number
  weeks: number
  isCurrent: boolean
}

/** Group the block sequence into roadmap segments and mark the current one. */
export function blockSegments(sequence: string[], currentWeek: number): BlockSegment[] {
  const segments: BlockSegment[] = []
  for (let i = 0; i < sequence.length; i++) {
    const type = sequence[i]
    const last = segments[segments.length - 1]
    if (last && last.type === type) {
      last.weeks += 1
    } else {
      segments.push({ type, startWeek: i + 1, weeks: 1, isCurrent: false })
    }
  }
  for (const seg of segments) {
    seg.isCurrent = currentWeek >= seg.startWeek && currentWeek < seg.startWeek + seg.weeks
  }
  return segments
}

export interface WeekSummary {
  // Training sessions (rest days excluded).
  sessionCount: number
  hardCount: number
  totalMinutes: number
  // The longest planned session, for the "long day" tile. Null on a week
  // with no training sessions.
  longestSession: Session | null
}

/** Aggregate the week's sessions into the summary-row numbers. */
export function weekSummary(sessions: Session[]): WeekSummary {
  const training = sessions.filter((s) => s.type !== 'rest')
  const hardCount = training.filter((s) => s.intensity === 'hard').length
  const totalMinutes = training.reduce((sum, s) => sum + (s.durationMin || 0), 0)
  let longestSession: Session | null = null
  for (const s of training) {
    if (!longestSession || s.durationMin > longestSession.durationMin) longestSession = s
  }
  return { sessionCount: training.length, hardCount, totalMinutes, longestSession }
}

/** Daniels pace-zone codes in fastest-to-slowest display order. */
export const PACE_ZONE_ORDER = ['R', 'I', 'T', 'M', 'E'] as const

/** Friendly label for each Daniels pace zone (E/M/T/I/R). */
export const PACE_ZONE_LABELS: Record<string, string> = {
  E: 'easy',
  M: 'marathon',
  T: 'threshold',
  I: 'interval',
  R: 'rep',
}

/** Human-readable name for a Daniels pace zone; unknown codes pass through. */
export function paceZoneLabel(zone: string): string {
  return PACE_ZONE_LABELS[zone] ?? zone
}

/**
 * Compact one-line preview of a session's main work for the day card.
 * Runs show the pace zone (or the raw pace) and HR zone; other sessions show
 * the first exercise names, collapsing long lists to "+N more". `nameOf`
 * resolves an exercise id to its display name.
 */
export function mainWorkPreview(session: Session, nameOf: (id: string) => string): string {
  if (session.type === 'rest') return ''
  if (session.type.startsWith('run')) {
    const item = (session.mainWork ?? [])[0]
    const parts: string[] = []
    if (item?.paceZone) parts.push(`${paceZoneLabel(item.paceZone)} pace`)
    else if (item?.paceSecondsPerKm) parts.push(fmtPace(item.paceSecondsPerKm))
    if (item?.hrZone) parts.push(`HR zone ${item.hrZone.zone}`)
    return parts.join(' · ')
  }
  const ids: string[] = []
  for (const item of session.mainWork ?? []) {
    if (item.exerciseId && !ids.includes(item.exerciseId)) ids.push(item.exerciseId)
  }
  if (ids.length === 0) {
    return session.skillBlock
      ? `${session.skillBlock.skillName}: ${session.skillBlock.nodeName}`
      : ''
  }
  const names = ids.map(nameOf)
  if (names.length <= 3) return names.join(' · ')
  return `${names[0]} · ${names[1]} +${names.length - 2} more`
}

/** ISO-8601 week id for a date ("2026-W27"), matching the API's week keys. */
export function isoWeekId(date: Date): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  const dayNum = d.getUTCDay() || 7
  // Shift to the Thursday of the same ISO week; its calendar year is the ISO year.
  d.setUTCDate(d.getUTCDate() + 4 - dayNum)
  const year = d.getUTCFullYear()
  const yearStart = Date.UTC(year, 0, 1)
  const week = Math.ceil(((d.getTime() - yearStart) / 86400000 + 1) / 7)
  return `${year}-W${String(week).padStart(2, '0')}`
}

/** Local calendar date as "YYYY-MM-DD" (no UTC shift). */
export function localIsoDate(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

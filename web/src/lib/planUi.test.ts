import { describe, expect, it } from 'vitest'
import { blockSegments, isoWeekId, mainWorkPreview, weekSummary } from './planUi'
import type { Session } from './types'

function session(overrides: Partial<Session>): Session {
  return {
    id: 's1',
    date: '2026-06-29',
    day: 'mon',
    type: 'strength',
    title: 'Full body',
    intensity: 'moderate',
    durationClass: null,
    durationMin: 45,
    anchor: false,
    required: true,
    level: null,
    status: 'planned',
    mainWork: [],
    ...overrides,
  }
}

describe('blockSegments', () => {
  it('groups consecutive same-type weeks into one segment', () => {
    const segs = blockSegments(['base', 'base', 'build', 'deload'], 1)
    expect(segs).toHaveLength(3)
    expect(segs[0]).toMatchObject({ type: 'base', startWeek: 1, weeks: 2, isCurrent: true })
    expect(segs[1]).toMatchObject({ type: 'build', startWeek: 3, weeks: 1, isCurrent: false })
    expect(segs[2]).toMatchObject({ type: 'deload', startWeek: 4, weeks: 1, isCurrent: false })
  })

  it('marks the current segment from the mesocycle week', () => {
    const segs = blockSegments(['base', 'base', 'build', 'deload'], 3)
    expect(segs.map((s) => s.isCurrent)).toEqual([false, true, false])
  })

  it('marks the second week of a two-week block as current', () => {
    const segs = blockSegments(['base', 'base', 'build', 'deload'], 2)
    expect(segs[0].isCurrent).toBe(true)
    expect(segs[1].isCurrent).toBe(false)
  })

  it('handles an empty sequence', () => {
    expect(blockSegments([], 1)).toEqual([])
  })
})

describe('weekSummary', () => {
  it('counts training sessions, hard sessions and total minutes without rest days', () => {
    const summary = weekSummary([
      session({ id: 'a', intensity: 'hard', durationMin: 60 }),
      session({ id: 'b', type: 'run-easy', intensity: 'easy', durationMin: 40 }),
      session({ id: 'c', type: 'rest', intensity: 'rest', durationMin: 0 }),
      session({ id: 'd', intensity: 'hard', durationMin: 50 }),
    ])
    expect(summary.sessionCount).toBe(3)
    expect(summary.hardCount).toBe(2)
    expect(summary.totalMinutes).toBe(150)
  })

  it('picks the longest training session as the long day', () => {
    const long = session({ id: 'long', type: 'run-long', day: 'sat', durationMin: 90 })
    const summary = weekSummary([session({ id: 'a', durationMin: 45 }), long])
    expect(summary.longestSession?.id).toBe('long')
  })

  it('returns zeros and no long day for an all-rest week', () => {
    const summary = weekSummary([session({ type: 'rest', durationMin: 0 })])
    expect(summary).toMatchObject({ sessionCount: 0, hardCount: 0, totalMinutes: 0 })
    expect(summary.longestSession).toBeNull()
  })
})

describe('mainWorkPreview', () => {
  const nameOf = (id: string) => id.toUpperCase()

  it('lists up to three exercise names', () => {
    const s = session({
      mainWork: [{ exerciseId: 'squat' }, { exerciseId: 'row' }, { exerciseId: 'plank' }],
    })
    expect(mainWorkPreview(s, nameOf)).toBe('SQUAT · ROW · PLANK')
  })

  it('collapses longer lists to two names plus a count', () => {
    const s = session({
      mainWork: [
        { exerciseId: 'squat' },
        { exerciseId: 'row' },
        { exerciseId: 'plank' },
        { exerciseId: 'lunge' },
        { exerciseId: 'squat' }, // duplicate, ignored
      ],
    })
    expect(mainWorkPreview(s, nameOf)).toBe('SQUAT · ROW +2 more')
  })

  it('shows the pace zone and HR zone for runs', () => {
    const s = session({
      type: 'run-easy',
      mainWork: [{ exerciseId: 'run', paceZone: 'E', hrZone: { zone: 2, lo: 120, hi: 140 } }],
    })
    expect(mainWorkPreview(s, nameOf)).toBe('easy pace · HR zone 2')
  })

  it('falls back to the raw pace when there is no zone name', () => {
    const s = session({
      type: 'run-tempo',
      mainWork: [{ exerciseId: 'run', paceSecondsPerKm: 270 }],
    })
    expect(mainWorkPreview(s, nameOf)).toBe('4:30/km')
  })

  it('falls back to the skill block when there is no main work', () => {
    const s = session({
      type: 'skill',
      mainWork: [],
      skillBlock: {
        skillId: 'handstand',
        skillName: 'Handstand',
        nodeId: 'n1',
        nodeName: 'Wall hold',
        drill: { exerciseId: 'wall-hold', dosage: '3 x 30s' },
        regression: null,
        progression: null,
        stopConditions: [],
      },
    })
    expect(mainWorkPreview(s, nameOf)).toBe('Handstand: Wall hold')
  })

  it('is empty for rest days', () => {
    expect(mainWorkPreview(session({ type: 'rest' }), nameOf)).toBe('')
  })
})

describe('isoWeekId', () => {
  it('matches Python isocalendar for a mid-year date', () => {
    expect(isoWeekId(new Date(2026, 6, 2))).toBe('2026-W27')
  })

  it('handles a year starting mid-week', () => {
    expect(isoWeekId(new Date(2026, 0, 1))).toBe('2026-W01')
  })

  it('assigns late December to the next ISO year when it belongs there', () => {
    expect(isoWeekId(new Date(2024, 11, 30))).toBe('2025-W01')
  })

  it('assigns early January to the previous ISO year when it belongs there', () => {
    expect(isoWeekId(new Date(2021, 0, 1))).toBe('2020-W53')
  })

  it('handles a 53-week year', () => {
    expect(isoWeekId(new Date(2026, 11, 28))).toBe('2026-W53')
  })
})

import { describe, expect, it } from 'vitest'
import { loggedSessionIds, sessionKind, trainingScore, weekStripDays } from './todayUi'
import type { ScoreMap, Session, WorkoutLog } from './types'

function score(value: number): ScoreMap[string] {
  return { score: value, base: value, evidence: [] }
}

function session(overrides: Partial<Session>): Session {
  return {
    id: 'w1-mon',
    date: '2026-06-29',
    day: 'monday',
    type: 'strength',
    title: 'Full body strength',
    intensity: 'hard',
    durationClass: null,
    durationMin: 60,
    anchor: true,
    required: true,
    level: null,
    status: 'planned',
    mainWork: [],
    ...overrides,
  }
}

describe('trainingScore', () => {
  it('is null with no score map', () => {
    expect(trainingScore(null)).toBeNull()
  })

  it('is null with an empty map', () => {
    expect(trainingScore({})).toBeNull()
  })

  it('averages the nine domains and rescales 0..5 to 0..100', () => {
    const map: ScoreMap = {
      strength: score(3),
      hypertrophyOrPhysique: score(2),
      runningEndurance: score(4),
      speedOrPower: score(2),
      mobility: score(3),
      calisthenicsSkill: score(1),
      recovery: score(4),
      nutritionConsistency: score(3),
      bodyMaintenance: score(2),
    }
    // mean = 24/9 = 2.666..; /5*100 = 53.33 -> 53
    expect(trainingScore(map)).toBe(53)
  })

  it('maps all-fives to 100 and all-zeros to 0', () => {
    const fives = Object.fromEntries(
      ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'].map((k) => [k, score(5)]),
    )
    const zeros = Object.fromEntries(
      ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'].map((k) => [k, score(0)]),
    )
    expect(trainingScore(fives)).toBe(100)
    expect(trainingScore(zeros)).toBe(0)
  })
})

describe('sessionKind', () => {
  it('collapses planner types into strip families', () => {
    expect(sessionKind('strength')).toBe('strength')
    expect(sessionKind('run-easy')).toBe('run')
    expect(sessionKind('run-long')).toBe('run')
    expect(sessionKind('run-intervals')).toBe('run')
    expect(sessionKind('skill')).toBe('skill')
    expect(sessionKind('mobility')).toBe('mobility')
    expect(sessionKind('recovery')).toBe('mobility')
    expect(sessionKind('rest')).toBe('rest')
    expect(sessionKind('something-else')).toBe('other')
  })
})

describe('loggedSessionIds', () => {
  it('collects finished logs and skips in-progress ones', () => {
    const workouts: WorkoutLog[] = [
      { sessionId: 'w1-mon', inProgress: false },
      { sessionId: 'w1-tue', inProgress: true },
      { sessionId: 'w1-wed' },
    ]
    const ids = loggedSessionIds(workouts)
    expect(ids.has('w1-mon')).toBe(true)
    expect(ids.has('w1-tue')).toBe(false)
    expect(ids.has('w1-wed')).toBe(true)
  })

  it('is empty for null input', () => {
    expect(loggedSessionIds(null).size).toBe(0)
  })
})

describe('weekStripDays', () => {
  const week: Session[] = [
    session({ id: 'w1-mon', date: '2026-06-29', type: 'strength' }),
    session({ id: 'w1-tue', date: '2026-06-30', type: 'run-easy', title: 'Easy run' }),
    session({ id: 'w1-wed', date: '2026-07-01', type: 'rest', title: 'Rest' }),
    session({ id: 'w1-thu', date: '2026-07-02', type: 'skill', title: 'Handstand work' }),
    session({ id: 'w1-fri', date: '2026-07-03', type: 'strength' }),
    session({ id: 'w1-sat', date: '2026-07-04', type: 'run-long', title: 'Long run' }),
    session({ id: 'w1-sun', date: '2026-07-05', type: 'rest', title: 'Rest' }),
  ]

  it('renders seven ghost cells with no plan', () => {
    const days = weekStripDays(null, '2026-07-02', new Set())
    expect(days).toHaveLength(7)
    expect(days.every((d) => d.state === 'empty' && d.kind === null)).toBe(true)
    expect(days.map((d) => d.letter).join('')).toBe('MTWTFSS')
  })

  it('marks done, today, planned, and rest states', () => {
    const days = weekStripDays(week, '2026-07-02', new Set(['w1-mon', 'w1-tue']))
    expect(days.map((d) => d.state)).toEqual([
      'done',
      'done',
      'rest',
      'today',
      'planned',
      'planned',
      'rest',
    ])
    expect(days[3].isToday).toBe(true)
    expect(days.filter((d) => d.isToday)).toHaveLength(1)
  })

  it('orders cells Mon..Sun by date regardless of input order', () => {
    const shuffled = [...week].reverse()
    const days = weekStripDays(shuffled, '2026-07-02', new Set())
    expect(days.map((d) => d.date)).toEqual(week.map((s) => s.date))
    expect(days.map((d) => d.letter).join('')).toBe('MTWTFSS')
  })

  it('keeps a done rest-day cell as rest and highlights a rest today', () => {
    const days = weekStripDays(week, '2026-07-01', new Set(['w1-wed']))
    expect(days[2].state).toBe('rest')
    expect(days[2].isToday).toBe(true)
  })
})

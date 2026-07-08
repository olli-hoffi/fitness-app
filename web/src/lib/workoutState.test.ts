import { describe, it, expect } from 'vitest'
import { initLog, toggleSet, completion, restSecondsFor } from './workoutState'
import type { Session, WorkoutLog } from './types'

function strengthSession(): Session {
  return {
    id: 'w1-1',
    date: '2026-07-06',
    day: 'mon',
    type: 'strength',
    title: 'Barbell Basics',
    intensity: 'hard',
    durationClass: 'standard',
    durationMin: 60,
    anchor: true,
    required: true,
    level: 'intermediate',
    status: 'planned',
    warmup: ['cat-cow'],
    cooldown: ['hamstring-stretch'],
    skillBlock: null,
    mainWork: [
      { exerciseId: 'back-squat', sets: 4, reps: 6, loadHint: '2 RIR', restSeconds: 180 },
      { exerciseId: 'push-up', sets: 3, reps: 8, restSeconds: 90 },
    ],
  }
}

function runSession(): Session {
  return {
    id: 'w1-2',
    date: '2026-07-07',
    day: 'tue',
    type: 'run-easy',
    title: 'Easy Run',
    intensity: 'easy',
    durationClass: 'standard',
    durationMin: 40,
    anchor: false,
    required: false,
    level: null,
    status: 'planned',
    mainWork: [
      { exerciseId: 'run-easy', sets: 1, timeSeconds: 2400, paceZone: 'E', paceSecondsPerKm: 450 },
    ],
  }
}

describe('initLog', () => {
  it('produces a save-ready log carrying sessionId, weekId, sessionType and default completion', () => {
    const s = strengthSession()
    const log = initLog(s, null)
    expect(log.sessionId).toBe('w1-1')
    expect(log.weekId).toBe('2026-07-06') // derived when the session date leads the week
    expect(log.sessionType).toBe('strength')
    expect(log.completion).toBe('aborted') // nothing done yet
    expect(log.inProgress).toBe(true)
    expect(log.blocks.length).toBe(2)
  })

  it('pre-fills actual from planned mainWork', () => {
    const log = initLog(strengthSession(), null)
    expect(log.blocks[0].exerciseId).toBe('back-squat')
    expect(log.blocks[0].sets.length).toBe(4)
    // each planned set pre-filled with planned reps as the actual starting point
    expect(log.blocks[0].sets[0].reps).toBe(6)
    expect(log.blocks[0].sets.every((set) => set.done === false)).toBe(true)
  })

  it('carries lastValues per block from the previous log of the same session type', () => {
    const prev: WorkoutLog = {
      sessionId: 'w0-1',
      weekId: '2026-06-29',
      sessionType: 'strength',
      completion: 'full',
      strengthSets: [
        { exerciseId: 'back-squat', weight: 60, reps: 6 },
        { exerciseId: 'back-squat', weight: 60, reps: 6 },
        { exerciseId: 'push-up', weight: 0, reps: 8 },
      ],
    }
    const log = initLog(strengthSession(), prev)
    expect(log.blocks[0].lastValues).toEqual({ weight: 60, reps: 6 })
    expect(log.blocks[1].lastValues).toEqual({ weight: 0, reps: 8 })
  })

  it('builds a single run block for run sessions', () => {
    const log = initLog(runSession(), null)
    expect(log.blocks.length).toBe(1)
    expect(log.blocks[0].kind).toBe('run')
  })
})

describe('toggleSet', () => {
  it('marks a set done and is immutable', () => {
    const log = initLog(strengthSession(), null)
    const next = toggleSet(log, 0, 0)
    expect(next).not.toBe(log)
    expect(next.blocks).not.toBe(log.blocks)
    expect(log.blocks[0].sets[0].done).toBe(false) // original untouched
    expect(next.blocks[0].sets[0].done).toBe(true)
  })

  it('toggles back to not-done on a second call', () => {
    const log = initLog(strengthSession(), null)
    const done = toggleSet(log, 0, 0)
    const undone = toggleSet(done, 0, 0)
    expect(undone.blocks[0].sets[0].done).toBe(false)
  })

  it('edits the actual values when passed', () => {
    const log = initLog(strengthSession(), null)
    const next = toggleSet(log, 0, 0, { weight: 62.5, reps: 5 })
    expect(next.blocks[0].sets[0].weight).toBe(62.5)
    expect(next.blocks[0].sets[0].reps).toBe(5)
    expect(next.blocks[0].sets[0].done).toBe(true)
  })
})

describe('completion', () => {
  it('is aborted when nothing is done', () => {
    const log = initLog(strengthSession(), null)
    expect(completion(log)).toBe('aborted')
  })

  it('is partial when some but not all sets are done', () => {
    let log = initLog(strengthSession(), null)
    log = toggleSet(log, 0, 0)
    expect(completion(log)).toBe('partial')
  })

  it('is full when every set in every block is done', () => {
    let log = initLog(strengthSession(), null)
    log.blocks.forEach((block, bi) =>
      block.sets.forEach((_set, si) => {
        log = toggleSet(log, bi, si)
      }),
    )
    expect(completion(log)).toBe('full')
  })
})

describe('restSecondsFor', () => {
  it('reads restSeconds from the block', () => {
    const log = initLog(strengthSession(), null)
    expect(restSecondsFor(log.blocks[0])).toBe(180)
  })

  it('falls back to a sane default when restSeconds is absent', () => {
    const log = initLog(runSession(), null)
    expect(restSecondsFor(log.blocks[0])).toBeGreaterThan(0)
  })
})

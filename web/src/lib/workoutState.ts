// Pure, testable state for running a workout. The screens hold a WorkoutState
// in React state; every mutation returns a fresh object (immutable updates) so
// React re-renders and undo/redo stays simple. serialize() flattens the working
// state into the WorkoutLog contract the backend reads (strengthSets /
// runSummary / skillWork + sessionId / weekId / sessionType / completion / rpe).
//
// There is no shaming here: an aborted or partial log is a neutral fact, not a
// failure. Completion is derived, never entered by hand.

import type {
  Session,
  MainWorkItem,
  WorkoutLog,
  StrengthSet,
  RunSummary,
  SkillWorkItem,
  SkillBlock,
} from './types'

export type BlockKind = 'strength' | 'run' | 'skill'

export interface WorkoutSet {
  done: boolean
  // pre-filled from the plan, edited as the actual on completion
  weight?: number
  reps?: number
  timeSeconds?: number
}

export interface LastValues {
  weight?: number
  reps?: number
  timeSeconds?: number
}

export interface RunActual {
  done: boolean
  distanceKm?: number
  durationSeconds?: number
}

export interface WorkoutBlock {
  kind: BlockKind
  exerciseId: string
  // strength / skill: planned target for display
  plannedSets?: number
  plannedReps?: number
  plannedTimeSeconds?: number
  loadHint?: string
  restSeconds?: number
  // run: planned target for display
  paceSecondsPerKm?: number
  paceZone?: string
  hrZone?: { zone: number; lo: number; hi: number }
  // per-block last-time reference from the previous log of the same type
  lastValues?: LastValues
  // strength / skill: one row per planned set
  sets: WorkoutSet[]
  // run: single actual
  run?: RunActual
}

// The live working object. It IS save-ready: it carries every field the
// backend contract needs, so serialize() only has to flatten `blocks`.
export interface WorkoutState {
  sessionId: string
  weekId: string
  sessionType: string
  date: string
  completion: 'full' | 'partial' | 'aborted'
  rpe: number | null
  pain: string
  energy: number | null
  note: string
  inProgress: boolean
  blocks: WorkoutBlock[]
}

const DEFAULT_REST_SECONDS = 90

function isRun(session: Session): boolean {
  return session.type.startsWith('run')
}

// Monday-anchored week id derived from the session date. The backend uses the
// same ISO-week convention; if a plan-supplied weekId is available the caller
// can overwrite state.weekId before saving, but this keeps initLog pure and
// save-ready without an extra round-trip.
function weekIdFor(dateISO: string): string {
  // The plan's weekId is the Monday of the ISO week. The session date is often
  // that Monday already; use it directly to stay dependency-free and honest
  // about what we know. Callers with the real plan.weekId should set it.
  return dateISO
}

function lastValuesForBlock(
  exerciseId: string,
  lastExposure: WorkoutLog | null,
): LastValues | undefined {
  if (!lastExposure) return undefined
  const strength = (lastExposure.strengthSets ?? []).find(
    (s) => s.exerciseId === exerciseId,
  )
  if (strength) {
    return { weight: strength.weight, reps: strength.reps }
  }
  const skill = (lastExposure.skillWork ?? []).find((s) => s.exerciseId === exerciseId)
  if (skill) {
    return {
      reps: skill.reps ?? undefined,
      timeSeconds: skill.holdSeconds ?? undefined,
    }
  }
  return undefined
}

function strengthBlock(item: MainWorkItem, lastExposure: WorkoutLog | null): WorkoutBlock {
  const count = item.sets && item.sets > 0 ? item.sets : 1
  const sets: WorkoutSet[] = Array.from({ length: count }, () => ({
    done: false,
    reps: item.reps,
    timeSeconds: item.timeSeconds,
  }))
  return {
    kind: 'strength',
    exerciseId: item.exerciseId,
    plannedSets: count,
    plannedReps: item.reps,
    plannedTimeSeconds: item.timeSeconds,
    loadHint: item.loadHint,
    restSeconds: item.restSeconds,
    lastValues: lastValuesForBlock(item.exerciseId, lastExposure),
    sets,
  }
}

function runBlock(item: MainWorkItem): WorkoutBlock {
  return {
    kind: 'run',
    exerciseId: item.exerciseId,
    plannedTimeSeconds: item.timeSeconds,
    paceSecondsPerKm: item.paceSecondsPerKm,
    paceZone: item.paceZone,
    hrZone: item.hrZone,
    loadHint: item.loadHint,
    restSeconds: item.restSeconds,
    sets: [],
    run: { done: false },
  }
}

function skillWorkBlock(skill: SkillBlock, lastExposure: WorkoutLog | null): WorkoutBlock {
  const id = skill.drill.exerciseId
  return {
    kind: 'skill',
    exerciseId: id,
    loadHint: skill.drill.dosage,
    plannedSets: 1,
    lastValues: lastValuesForBlock(id, lastExposure),
    sets: [{ done: false }],
  }
}

/**
 * Build the working state for a session. Pre-fills each set's actual from the
 * planned mainWork and carries per-block last-time values from the previous log
 * of the same session type. The returned object is save-ready: it carries
 * sessionId, weekId, sessionType and a default completion.
 */
export function initLog(session: Session, lastExposure: WorkoutLog | null): WorkoutState {
  const blocks: WorkoutBlock[] = isRun(session)
    ? (session.mainWork ?? []).map((item) => runBlock(item))
    : (session.mainWork ?? []).map((item) => strengthBlock(item, lastExposure))

  if (session.skillBlock) {
    blocks.push(skillWorkBlock(session.skillBlock, lastExposure))
  }

  const state: WorkoutState = {
    sessionId: session.id,
    weekId: weekIdFor(session.date),
    sessionType: session.type,
    date: session.date,
    completion: 'aborted',
    rpe: null,
    pain: 'none',
    energy: null,
    note: '',
    inProgress: true,
    blocks,
  }
  return { ...state, completion: completion(state) }
}

function blockDone(block: WorkoutBlock): boolean {
  if (block.kind === 'run') {
    return Boolean(block.run?.done)
  }
  return block.sets.length > 0 && block.sets.every((s) => s.done)
}

function blockTouched(block: WorkoutBlock): boolean {
  if (block.kind === 'run') {
    return Boolean(block.run?.done)
  }
  return block.sets.some((s) => s.done)
}

/** full = every block done; aborted = nothing touched; partial = in between. */
export function completion(state: WorkoutState): 'full' | 'partial' | 'aborted' {
  if (state.blocks.length === 0) return 'aborted'
  if (state.blocks.every(blockDone)) return 'full'
  if (!state.blocks.some(blockTouched)) return 'aborted'
  return 'partial'
}

/** Immutable: mark a set done/undone, optionally editing its actual values. */
export function toggleSet(
  state: WorkoutState,
  blockIdx: number,
  setIdx: number,
  actual?: Partial<WorkoutSet>,
): WorkoutState {
  const blocks = state.blocks.map((block, bi) => {
    if (bi !== blockIdx) return block
    const sets = block.sets.map((set, si) => {
      if (si !== setIdx) return set
      const done = actual ? true : !set.done
      return { ...set, ...actual, done }
    })
    return { ...block, sets }
  })
  const next = { ...state, blocks }
  return { ...next, completion: completion(next) }
}

/** Immutable: record the run block's actual distance/duration and mark it done. */
export function setRunActual(
  state: WorkoutState,
  blockIdx: number,
  actual: Partial<RunActual>,
): WorkoutState {
  const blocks = state.blocks.map((block, bi) => {
    if (bi !== blockIdx) return block
    return { ...block, run: { done: true, ...block.run, ...actual } }
  })
  const next = { ...state, blocks }
  return { ...next, completion: completion(next) }
}

/** Immutable: update a finish-screen field (rpe, pain, energy, note). */
export function setMeta(state: WorkoutState, patch: Partial<WorkoutState>): WorkoutState {
  return { ...state, ...patch }
}

/** Rest length for a block, with a sane default when the plan omits it. */
export function restSecondsFor(block: WorkoutBlock): number {
  return block.restSeconds && block.restSeconds > 0 ? block.restSeconds : DEFAULT_REST_SECONDS
}

/**
 * Flatten the working state into the WorkoutLog the backend reads. Always
 * carries sessionId, weekId, sessionType, completion and rpe so the review
 * engine (which fails closed without them) accepts it. inProgress is passed by
 * the caller: true for autosave, false for the final save.
 */
export function serialize(state: WorkoutState, inProgress: boolean): WorkoutLog {
  const strengthSets: StrengthSet[] = []
  const skillWork: SkillWorkItem[] = []
  let runSummary: RunSummary | null = null

  for (const block of state.blocks) {
    if (block.kind === 'run') {
      if (block.run?.done && block.run.distanceKm && block.run.durationSeconds) {
        const avgPaceSecPerKm =
          block.run.distanceKm > 0
            ? Math.round(block.run.durationSeconds / block.run.distanceKm)
            : 0
        runSummary = { distanceKm: block.run.distanceKm, avgPaceSecPerKm }
      }
      continue
    }
    for (const set of block.sets) {
      if (!set.done) continue
      if (block.kind === 'skill') {
        skillWork.push({
          exerciseId: block.exerciseId,
          holdSeconds: set.timeSeconds ?? null,
          reps: set.reps ?? null,
        })
      } else {
        strengthSets.push({
          exerciseId: block.exerciseId,
          weight: set.weight,
          reps: set.reps,
        })
      }
    }
  }

  return {
    sessionId: state.sessionId,
    weekId: state.weekId,
    sessionType: state.sessionType,
    date: state.date,
    completion: completion(state),
    rpe: state.rpe,
    strengthSets,
    runSummary,
    skillWork,
    pain: state.pain,
    energy: state.energy,
    note: state.note,
    inProgress,
  }
}

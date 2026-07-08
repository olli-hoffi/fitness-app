// Pure helpers for the Progress dashboard: domain ordering/labels, level
// bands, the lagging/emphasize/protect readout, and PR value formatting.
// Kept out of the screen component so the math is unit-testable.

import type { DomainScore, Pr } from './types'
import { fmtPace } from './format'

// Canonical order of the nine domains; used to build skeleton axes when the
// score endpoint has no baseline to report against.
export const DOMAIN_ORDER = [
  'strength',
  'hypertrophyOrPhysique',
  'runningEndurance',
  'speedOrPower',
  'mobility',
  'calisthenicsSkill',
  'recovery',
  'nutritionConsistency',
  'bodyMaintenance',
] as const

export const DOMAIN_LABELS: Record<string, string> = {
  strength: 'Strength',
  hypertrophyOrPhysique: 'Physique',
  runningEndurance: 'Running',
  speedOrPower: 'Speed/Power',
  mobility: 'Mobility',
  calisthenicsSkill: 'Skill',
  recovery: 'Recovery',
  nutritionConsistency: 'Nutrition',
  bodyMaintenance: 'Body maint.',
}

/** Map a 0..5 domain score to its named band. */
export function levelBand(score: number): string {
  if (score >= 4.5) return 'Elite'
  if (score >= 3.5) return 'Advanced'
  if (score >= 2.5) return 'Solid'
  if (score >= 1.5) return 'Developing'
  return 'Foundation'
}

export type Readout = 'lagging' | 'emphasize' | 'protect'

/** Classify a scored domain: under baseline = lagging, well evidenced =
 * protect, otherwise a candidate to emphasize. */
export function readoutFor(score: DomainScore): Readout {
  if (score.score < score.base - 0.5) return 'lagging'
  if (score.evidence.length >= 3) return 'protect'
  return 'emphasize'
}

/** Human PR value: lifts as kg e1RM, paces as mm:ss/km, skills as raw best. */
export function fmtPrValue(kind: Pr['kind'], value: number): string {
  if (kind === 'lift') return `${Math.round(value)} kg e1RM`
  if (kind === 'pace') return fmtPace(value)
  return `${value} best`
}

// Placeholder muscle groups for the muscle-volume skeleton, drawn from the
// exercise library's targetMuscles vocabulary.
export const GHOST_MUSCLES = [
  'chest',
  'lats',
  'shoulders',
  'quads',
  'hamstrings',
  'glutes',
  'core',
  'biceps',
  'triceps',
] as const

import { describe, expect, it } from 'vitest'
import { DOMAIN_LABELS, DOMAIN_ORDER, fmtPrValue, levelBand, readoutFor } from './progressUi'

describe('levelBand', () => {
  it('maps a zero score to Foundation', () => {
    expect(levelBand(0)).toBe('Foundation')
  })

  it('maps band boundaries correctly', () => {
    expect(levelBand(1.5)).toBe('Developing')
    expect(levelBand(2.5)).toBe('Solid')
    expect(levelBand(3.5)).toBe('Advanced')
    expect(levelBand(4.5)).toBe('Elite')
  })

  it('stays below the band just under a boundary', () => {
    expect(levelBand(3.4)).toBe('Solid')
  })
})

describe('readoutFor', () => {
  it('flags a score well under baseline as lagging', () => {
    expect(readoutFor({ score: 2, base: 3, evidence: [] })).toBe('lagging')
  })

  it('protects a domain with plenty of recent evidence', () => {
    expect(readoutFor({ score: 3.5, base: 3, evidence: ['a', 'b', 'c'] })).toBe('protect')
  })

  it('suggests emphasize otherwise', () => {
    expect(readoutFor({ score: 3, base: 3, evidence: ['a'] })).toBe('emphasize')
  })
})

describe('fmtPrValue', () => {
  it('rounds lift e1RM to whole kg', () => {
    expect(fmtPrValue('lift', 92.4)).toBe('92 kg e1RM')
  })

  it('formats pace as mm:ss/km', () => {
    expect(fmtPrValue('pace', 270)).toBe('4:30/km')
  })

  it('shows skill values as a raw best', () => {
    expect(fmtPrValue('skill', 12)).toBe('12 best')
  })
})

describe('domain constants', () => {
  it('covers all nine domains with labels', () => {
    expect(DOMAIN_ORDER).toHaveLength(9)
    for (const key of DOMAIN_ORDER) {
      expect(DOMAIN_LABELS[key]).toBeTruthy()
    }
  })
})

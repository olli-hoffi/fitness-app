import { describe, expect, it } from 'vitest'
import { barPercent, sortPresetsByRecent } from './nutritionUi'

describe('barPercent', () => {
  it('computes a plain percentage under target', () => {
    expect(barPercent(50, 100)).toBe(50)
  })

  it('computes 100 when value equals target', () => {
    expect(barPercent(100, 100)).toBe(100)
  })

  it('clamps display at the cap when far over target', () => {
    expect(barPercent(400, 100)).toBe(150)
  })

  it('allows a modest overshoot under the cap', () => {
    expect(barPercent(120, 100)).toBe(120)
  })

  it('returns 0 when target is 0 or missing to avoid divide by zero', () => {
    expect(barPercent(50, 0)).toBe(0)
  })

  it('returns 0 for a 0 value', () => {
    expect(barPercent(0, 100)).toBe(0)
  })

  it('handles negative values by flooring at 0', () => {
    expect(barPercent(-10, 100)).toBe(0)
  })
})

describe('sortPresetsByRecent', () => {
  it('sorts most-recently-used presets first', () => {
    const presets = [
      { id: 'a', name: 'Oats', lastUsed: '2026-06-01' },
      { id: 'b', name: 'Eggs', lastUsed: '2026-07-01' },
      { id: 'c', name: 'Rice bowl', lastUsed: '2026-06-15' },
    ]
    expect(sortPresetsByRecent(presets).map((p) => p.id)).toEqual(['b', 'c', 'a'])
  })

  it('places presets with no lastUsed after ones that have it', () => {
    const presets = [
      { id: 'a', name: 'Oats', lastUsed: '2026-06-01' },
      { id: 'b', name: 'Untried', lastUsed: undefined },
    ]
    expect(sortPresetsByRecent(presets).map((p) => p.id)).toEqual(['a', 'b'])
  })

  it('does not mutate the input array', () => {
    const presets = [
      { id: 'a', name: 'Oats', lastUsed: '2026-06-01' },
      { id: 'b', name: 'Eggs', lastUsed: '2026-07-01' },
    ]
    const copy = [...presets]
    sortPresetsByRecent(presets)
    expect(presets).toEqual(copy)
  })

  it('returns an empty array for empty input', () => {
    expect(sortPresetsByRecent([])).toEqual([])
  })
})

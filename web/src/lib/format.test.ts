import { describe, expect, it } from 'vitest'
import { fmtDate, fmtDuration, fmtPace } from './format'

describe('fmtPace', () => {
  it('formats whole minutes and seconds', () => {
    expect(fmtPace(270)).toBe('4:30/km')
  })

  it('pads seconds under 10', () => {
    expect(fmtPace(305)).toBe('5:05/km')
  })

  it('rounds fractional seconds', () => {
    expect(fmtPace(269.6)).toBe('4:30/km')
  })

  it('handles sub-minute pace', () => {
    expect(fmtPace(45)).toBe('0:45/km')
  })
})

describe('fmtDuration', () => {
  it('formats minutes under an hour', () => {
    expect(fmtDuration(45)).toBe('45 min')
  })

  it('formats exact hours', () => {
    expect(fmtDuration(60)).toBe('1h')
  })

  it('formats hours with remaining minutes', () => {
    expect(fmtDuration(90)).toBe('1h 30')
  })

  it('formats multiple hours', () => {
    expect(fmtDuration(135)).toBe('2h 15')
  })
})

describe('fmtDate', () => {
  it('formats an ISO date as weekday, day, month', () => {
    expect(fmtDate('2026-07-02')).toBe('Thu 2 Jul')
  })

  it('formats a single-digit day without leading zero', () => {
    expect(fmtDate('2026-01-05')).toBe('Mon 5 Jan')
  })
})

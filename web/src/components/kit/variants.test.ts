import { describe, expect, it } from 'vitest'
import { buttonClasses, pillClasses } from './variants'

describe('buttonClasses', () => {
  it('primary uses the accent gradient and a 44pt min target', () => {
    const c = buttonClasses('primary')
    expect(c).toContain('from-accent')
    expect(c).toContain('to-accent-2')
    expect(c).toContain('min-h-11')
  })

  it('secondary uses the glass-1 tier, not the gradient', () => {
    const c = buttonClasses('secondary')
    expect(c).toContain('glass-1')
    expect(c).not.toContain('from-accent')
  })

  it('ghost has no surface fill and no gradient', () => {
    const c = buttonClasses('ghost')
    expect(c).not.toContain('glass-1')
    expect(c).not.toContain('from-accent')
  })

  it('lg size raises the min target and fullWidth spans the row', () => {
    const c = buttonClasses('primary', 'lg', true)
    expect(c).toContain('min-h-14')
    expect(c).toContain('w-full')
  })

  it('defaults to primary md', () => {
    expect(buttonClasses()).toBe(buttonClasses('primary', 'md', false))
  })
})

describe('pillClasses', () => {
  it('maps each tone to its own colour ring', () => {
    expect(pillClasses('accent')).toContain('text-accent')
    expect(pillClasses('green')).toContain('text-green')
    expect(pillClasses('yellow')).toContain('text-yellow')
    expect(pillClasses('red')).toContain('text-red')
    expect(pillClasses('neutral')).toContain('text-neutral')
  })

  it('is always a rounded pill using the label type', () => {
    expect(pillClasses()).toContain('rounded-full')
    expect(pillClasses()).toContain('text-label')
  })
})

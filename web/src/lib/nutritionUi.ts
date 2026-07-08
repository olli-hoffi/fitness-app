// Pure display helpers for the Nutrition screen: bar fill math and preset
// ordering. No API calls, no React; kept separate so the math is unit-tested
// without mounting a component.

const BAR_CAP_PERCENT = 150

/**
 * value/target as a percentage for a MacroBar's fill width, clamped to a sane
 * display max (150%) so a big overshoot does not blow out the layout, and
 * floored at 0 so negative or missing values never invert the bar. Returns 0
 * when the target is missing or non-positive rather than dividing by zero.
 */
export function barPercent(value: number, target: number): number {
  if (!target || target <= 0) return 0
  const raw = (value / target) * 100
  return Math.max(0, Math.min(BAR_CAP_PERCENT, raw))
}

interface HasLastUsed {
  lastUsed?: string | null
  [key: string]: unknown
}

/**
 * Sort meal presets most-recently-used first. Presets without a lastUsed
 * date sort after every dated preset (never-used is not "oldest", it is
 * "unknown", so it goes last rather than first). Ties and undated presets
 * keep their original relative order (stable sort). Does not mutate input.
 */
export function sortPresetsByRecent<T extends HasLastUsed>(presets: T[]): T[] {
  return [...presets].sort((a, b) => {
    const aUsed = a.lastUsed ?? null
    const bUsed = b.lastUsed ?? null
    if (aUsed === null && bUsed === null) return 0
    if (aUsed === null) return 1
    if (bUsed === null) return -1
    return bUsed.localeCompare(aUsed)
  })
}

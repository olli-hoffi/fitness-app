import type { BlockPosition } from '../lib/types'
import { blockSegments } from '../lib/planUi'
import { GradientBanner } from './GradientBanner'

interface BlockStripProps {
  blockType: string
  position: BlockPosition
  adaptationTarget?: string
}

function titleCase(s: string): string {
  return s
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
}

// The periodization roadmap hero: which block we are in, week X of Y, the
// main adaptation target, and the whole mesocycle as labeled segments (Base /
// Build / Peak / Deload) with one cell per week. Past weeks are half-filled,
// the current week is bright with a ring, future weeks are faint. Prop
// contract is unchanged from the original strip.
export function BlockStrip({ blockType, position, adaptationTarget }: BlockStripProps) {
  const { week, of, sequence } = position
  const segments = blockSegments(sequence ?? [], week)

  return (
    <GradientBanner>
      <div className="text-[11px] font-semibold uppercase tracking-wide text-bg/60">
        Training cycle
      </div>
      <div className="mt-1 flex items-baseline justify-between gap-3">
        <span className="text-xl font-bold tracking-tight">{titleCase(blockType)} block</span>
        <span className="shrink-0 text-sm font-semibold text-bg/75">
          Week {week} of {of}
        </span>
      </div>
      {adaptationTarget ? (
        <p className="mt-1 text-sm font-medium text-bg/80">Focus: {adaptationTarget}</p>
      ) : null}

      {segments.length > 0 ? (
        <div className="mt-4 flex gap-2" aria-label={`Mesocycle roadmap, week ${week} of ${of}`}>
          {segments.map((seg) => (
            <div
              key={`${seg.type}-${seg.startWeek}`}
              className="min-w-0"
              style={{ flexGrow: seg.weeks, flexBasis: 0 }}
            >
              <div className="flex gap-1">
                {Array.from({ length: seg.weeks }, (_, i) => {
                  const weekNo = seg.startWeek + i
                  const cell =
                    weekNo === week
                      ? 'bg-bg ring-2 ring-bg/40'
                      : weekNo < week
                        ? 'bg-bg/55'
                        : 'bg-bg/20'
                  return (
                    <span
                      key={weekNo}
                      className={`h-2 flex-1 rounded-full ${cell}`}
                      aria-hidden
                    />
                  )
                })}
              </div>
              <div
                className={`mt-1.5 truncate text-center text-[10px] font-semibold ${
                  seg.isCurrent ? 'text-bg' : 'text-bg/55'
                }`}
              >
                {titleCase(seg.type)}
                {seg.isCurrent ? (
                  <span className="ml-1 rounded-full bg-bg/15 px-1.5 py-px text-[9px] font-bold uppercase">
                    now
                  </span>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </GradientBanner>
  )
}

// Inline SVG charts for the Progress dashboard: a stacked bar chart (load
// mix), a line chart (readiness/bodyweight series), and a horizontal bar
// list (muscle volume). No chart library. Every chart always renders its
// full frame (axes, tracks, gridlines); missing data becomes a skeleton
// with a quiet "no data yet" ghost instead of a bare sentence.

const WIDTH = 320
const HEIGHT = 140
const PAD = 8

interface StackedBarSeries {
  label: string
  color: string
}

interface StackedBarChartProps {
  weekIds: string[]
  values: Record<string, number[]>
  series: StackedBarSeries[]
}

export function StackedBarChart({ weekIds, values, series }: StackedBarChartProps) {
  // Even with no weeks at all, draw eight empty tracks so the frame reads
  // as a chart waiting for data.
  const ids = weekIds.length > 0 ? weekIds : Array.from({ length: 8 }, (_, i) => `ghost-${i}`)
  const isGhostFrame = weekIds.length === 0

  const totals = ids.map((_, i) => series.reduce((sum, s) => sum + (values[s.label]?.[i] ?? 0), 0))
  const max = Math.max(1, ...totals)
  const hasData = totals.some((t) => t > 0)
  const barWidth = (WIDTH - PAD * 2) / ids.length
  const innerBarWidth = barWidth * 0.6

  return (
    <div>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="w-full">
        {/* Empty tracks: one soft column per week, always visible. */}
        {ids.map((wid, i) => {
          const x = PAD + i * barWidth + (barWidth - innerBarWidth) / 2
          return (
            <rect
              key={`track-${wid}`}
              x={x}
              y={PAD}
              width={innerBarWidth}
              height={HEIGHT - PAD * 2}
              rx={3}
              fill="#aacbc40d"
            />
          )
        })}

        {/* Baseline axis. */}
        <line
          x1={PAD}
          y1={HEIGHT - PAD}
          x2={WIDTH - PAD}
          y2={HEIGHT - PAD}
          stroke="#2cc29540"
          strokeWidth={1}
        />

        {hasData
          ? ids.map((wid, i) => {
              const x = PAD + i * barWidth + (barWidth - innerBarWidth) / 2
              let yCursor = HEIGHT - PAD
              return (
                <g key={wid}>
                  {series.map((s) => {
                    const value = values[s.label]?.[i] ?? 0
                    const h = (value / max) * (HEIGHT - PAD * 2)
                    yCursor -= h
                    return (
                      <rect
                        key={s.label}
                        x={x}
                        y={yCursor}
                        width={innerBarWidth}
                        height={h}
                        fill={s.color}
                      />
                    )
                  })}
                </g>
              )
            })
          : (
            <text
              x={WIDTH / 2}
              y={HEIGHT / 2}
              fill="#8fb3aa"
              fontSize={10}
              textAnchor="middle"
              dominantBaseline="middle"
              opacity={0.8}
            >
              no data yet
            </text>
          )}
      </svg>
      <div className="mt-1 flex justify-between text-[10px] text-neutral">
        {ids.map((wid) => (
          <span key={wid}>{isGhostFrame ? '·' : wid.slice(5)}</span>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-3">
        {series.map((s) => (
          <div key={s.label} className="flex items-center gap-1 text-xs text-neutral">
            <span className="h-2 w-2 rounded-sm" style={{ backgroundColor: s.color }} />
            {s.label}
          </div>
        ))}
      </div>
    </div>
  )
}

interface LineChartProps {
  values: Array<number | null>
  labels?: string[]
  color?: string
  /** Unit suffix for the min/max gridline labels, e.g. "kg". */
  unit?: string
}

export function LineChart({ values, labels, color = '#00df81', unit }: LineChartProps) {
  const known = values.filter((v): v is number => v !== null)
  const hasLine = known.length >= 2

  const min = hasLine ? Math.min(...known) : 0
  const max = hasLine ? Math.max(...known) : 0
  const range = max - min || 1
  const step = values.length > 1 ? (WIDTH - PAD * 2) / (values.length - 1) : 0

  const points: string[] = []
  if (hasLine) {
    values.forEach((v, i) => {
      if (v === null) return
      const x = PAD + i * step
      const y = PAD + (HEIGHT - PAD * 2) * (1 - (v - min) / range)
      points.push(`${x.toFixed(1)},${y.toFixed(1)}`)
    })
  }

  const gridYs = [PAD, HEIGHT / 2, HEIGHT - PAD]

  return (
    <div>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="w-full">
        {/* Horizontal gridlines, always part of the frame. */}
        {gridYs.map((y) => (
          <line
            key={y}
            x1={PAD}
            y1={y}
            x2={WIDTH - PAD}
            y2={y}
            stroke={y === HEIGHT - PAD ? '#2cc29540' : '#2cc29518'}
            strokeWidth={1}
          />
        ))}

        {hasLine ? (
          <>
            <text x={PAD + 2} y={PAD - 1} fill="#8fb3aa" fontSize={8} opacity={0.9}>
              {max}
              {unit ? ` ${unit}` : ''}
            </text>
            <text x={PAD + 2} y={HEIGHT - PAD - 3} fill="#8fb3aa" fontSize={8} opacity={0.9}>
              {min}
              {unit ? ` ${unit}` : ''}
            </text>
            <polyline
              points={points.join(' ')}
              fill="none"
              stroke={color}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            {values.map((v, i) => {
              if (v === null) return null
              const x = PAD + i * step
              const y = PAD + (HEIGHT - PAD * 2) * (1 - (v - min) / range)
              return <circle key={i} cx={x} cy={y} r={2.5} fill={color} />
            })}
          </>
        ) : (
          <>
            {/* Skeleton: a flat dashed baseline plus the ghost label. */}
            <line
              x1={PAD}
              y1={HEIGHT * 0.62}
              x2={WIDTH - PAD}
              y2={HEIGHT * 0.62}
              stroke={color}
              strokeOpacity={0.35}
              strokeWidth={1.5}
              strokeDasharray="4 5"
            />
            <text
              x={WIDTH / 2}
              y={HEIGHT * 0.42}
              fill="#8fb3aa"
              fontSize={10}
              textAnchor="middle"
              dominantBaseline="middle"
              opacity={0.8}
            >
              no data yet
            </text>
          </>
        )}
      </svg>
      {labels ? (
        <div className="mt-1 flex justify-between text-[10px] text-neutral">
          {labels.map((l, i) => (
            <span key={`${l}-${i}`}>{l || '·'}</span>
          ))}
        </div>
      ) : null}
    </div>
  )
}

interface BarListItem {
  label: string
  value: number
}

interface BarListProps {
  items: BarListItem[]
  /** Unit shown after each value, e.g. "sets". */
  unit?: string
  /** Render as a ghost skeleton (dashed tracks, muted values). */
  ghost?: boolean
}

// Horizontal bar list, one row per item (muscle volume). Ghost mode keeps
// the full row structure with empty dashed tracks.
export function BarList({ items, unit = '', ghost = false }: BarListProps) {
  const max = Math.max(1, ...items.map((i) => i.value))

  return (
    <div className="space-y-2">
      {items.map((item) => {
        const pct = Math.round((item.value / max) * 100)
        return (
          <div key={item.label} className="flex items-center gap-2">
            <span
              className={`w-24 shrink-0 truncate text-xs capitalize ${
                ghost ? 'text-muted' : 'text-neutral'
              }`}
            >
              {item.label.replace(/-/g, ' ')}
            </span>
            <div
              className={`h-2.5 flex-1 overflow-hidden rounded-full ${
                ghost ? 'border border-dashed border-accent-2/25' : 'bg-white/5'
              }`}
            >
              {!ghost && item.value > 0 ? (
                <div
                  className="h-full rounded-full bg-gradient-to-r from-accent-2 to-accent"
                  style={{ width: `${pct}%` }}
                />
              ) : null}
            </div>
            <span
              className={`w-12 shrink-0 text-right text-xs tabular-nums ${
                ghost ? 'text-muted' : 'text-text'
              }`}
            >
              {item.value}
              {unit ? ` ${unit}` : ''}
            </span>
          </div>
        )
      })}
    </div>
  )
}

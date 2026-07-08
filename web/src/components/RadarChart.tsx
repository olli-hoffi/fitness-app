// Inline SVG radar chart for the 9 domain scores. No chart library. Always
// renders its full frame (rings, spokes, labels); when there is no data the
// score polygon is left out and a subtle "no data yet" ghost sits at the
// centre, so an empty state still looks like a chart, never a bare sentence.

interface RadarAxis {
  key: string
  label: string
  value: number
}

interface RadarChartProps {
  axes: RadarAxis[]
  max?: number
  onSelect?: (key: string) => void
  selectedKey?: string | null
  /** Force skeleton rendering (frame only, ghost label) even if axes carry values. */
  ghost?: boolean
}

const SIZE = 300
const CENTER = SIZE / 2
const RADIUS = 108

function pointFor(index: number, count: number, value: number, max: number): [number, number] {
  const angle = (Math.PI * 2 * index) / count - Math.PI / 2
  const r = (Math.max(0, Math.min(value, max)) / max) * RADIUS
  return [CENTER + r * Math.cos(angle), CENTER + r * Math.sin(angle)]
}

// Fallback frame so an empty axes array still draws a 9-spoke skeleton.
const GHOST_AXES: RadarAxis[] = Array.from({ length: 9 }, (_, i) => ({
  key: `ghost-${i}`,
  label: '',
  value: 0,
}))

export function RadarChart({ axes, max = 5, onSelect, selectedKey, ghost = false }: RadarChartProps) {
  const frameAxes = axes.length > 0 ? axes : GHOST_AXES
  const count = frameAxes.length
  const hasData = !ghost && axes.length > 0 && axes.some((a) => a.value > 0)

  const polygonPoints = frameAxes
    .map((axis, i) => pointFor(i, count, axis.value, max).join(','))
    .join(' ')

  const rings = [1, 2, 3, 4, 5].map((level) => level / max)

  return (
    <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="w-full">
      <defs>
        <radialGradient id="radar-fill" cx="50%" cy="50%" r="65%">
          <stop offset="0%" stopColor="#00df81" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#2cc295" stopOpacity="0.10" />
        </radialGradient>
      </defs>

      {rings.map((frac) => (
        <circle
          key={frac}
          cx={CENTER}
          cy={CENTER}
          r={RADIUS * frac}
          fill="none"
          stroke={frac === 1 ? '#2cc29540' : '#2cc29526'}
          strokeWidth={1}
        />
      ))}

      {/* Ring value labels up the top spoke: 1..5. */}
      {rings.map((frac, i) => (
        <text
          key={`ring-label-${frac}`}
          x={CENTER + 6}
          y={CENTER - RADIUS * frac + 3}
          fill="#8fb3aa"
          fontSize={7}
          opacity={0.7}
        >
          {i + 1}
        </text>
      ))}

      {frameAxes.map((axis, i) => {
        const [x, y] = pointFor(i, count, max, max)
        return (
          <line
            key={axis.key}
            x1={CENTER}
            y1={CENTER}
            x2={x}
            y2={y}
            stroke="#2cc29526"
            strokeWidth={1}
          />
        )
      })}

      {hasData ? (
        <>
          <polygon
            points={polygonPoints}
            fill="url(#radar-fill)"
            stroke="#00df81"
            strokeWidth={2}
            strokeLinejoin="round"
          />
          {axes.map((axis, i) => {
            const [x, y] = pointFor(i, count, axis.value, max)
            const active = selectedKey === axis.key
            return (
              <circle
                key={axis.key}
                cx={x}
                cy={y}
                r={active ? 5 : 3.5}
                fill={active ? '#f1f7f6' : '#00df81'}
                onClick={onSelect ? () => onSelect(axis.key) : undefined}
                style={onSelect ? { cursor: 'pointer' } : undefined}
              />
            )
          })}
        </>
      ) : (
        <>
          {/* Skeleton: a faint dashed inner ring plus a quiet ghost label. */}
          <circle
            cx={CENTER}
            cy={CENTER}
            r={RADIUS * 0.2}
            fill="none"
            stroke="#aacbc433"
            strokeWidth={1}
            strokeDasharray="3 4"
          />
          <text
            x={CENTER}
            y={CENTER + 2}
            fill="#8fb3aa"
            fontSize={9}
            textAnchor="middle"
            dominantBaseline="middle"
            opacity={0.8}
          >
            no data yet
          </text>
        </>
      )}

      {frameAxes.map((axis, i) => {
        if (!axis.label) return null
        const [lx, ly] = pointFor(i, count, max * 1.22, max)
        const active = selectedKey === axis.key
        return (
          <text
            key={axis.key}
            x={lx}
            y={ly}
            fill={active ? '#f1f7f6' : '#aacbc4'}
            fontSize={9.5}
            fontWeight={active ? 700 : 500}
            textAnchor="middle"
            dominantBaseline="middle"
            onClick={onSelect ? () => onSelect(axis.key) : undefined}
            style={onSelect ? { cursor: 'pointer' } : undefined}
          >
            {axis.label}
          </text>
        )
      })}
    </svg>
  )
}

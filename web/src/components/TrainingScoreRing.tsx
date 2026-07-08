// Circular progress dial for the headline training score (0..100). Inline
// SVG, no chart library. Always renders its full frame; with no score yet it
// shows a dashed skeleton ring and a quiet "no data yet" in place of the
// number, so the empty state still looks like the dial.

interface TrainingScoreRingProps {
  /** 0..100, or null for the skeleton state. */
  score: number | null
  /** Diameter in px (default 120). */
  size?: number
}

const STROKE = 9

export function TrainingScoreRing({ score, size = 120 }: TrainingScoreRingProps) {
  const radius = (size - STROKE) / 2
  const center = size / 2
  const circumference = 2 * Math.PI * radius
  const clamped = score === null ? 0 : Math.max(0, Math.min(100, score))
  const offset = circumference * (1 - clamped / 100)

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} aria-hidden>
        <defs>
          <linearGradient id="score-ring-fill" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#00df81" />
            <stop offset="100%" stopColor="#2cc295" />
          </linearGradient>
        </defs>
        {/* Track */}
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="#2cc29526"
          strokeWidth={STROKE}
          strokeDasharray={score === null ? '3 6' : undefined}
        />
        {/* Fill, from 12 o'clock clockwise */}
        {score !== null ? (
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke="url(#score-ring-fill)"
            strokeWidth={STROKE}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            transform={`rotate(-90 ${center} ${center})`}
          />
        ) : null}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        {score !== null ? (
          <span className="text-3xl font-bold leading-none tracking-tight text-text">
            {clamped}
          </span>
        ) : (
          <span className="px-3 text-center text-[10px] text-muted">no data yet</span>
        )}
      </div>
    </div>
  )
}

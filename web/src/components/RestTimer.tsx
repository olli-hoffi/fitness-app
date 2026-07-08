import { useEffect, useState } from 'react'

interface RestTimerProps {
  seconds: number
  // change this to (re)start the countdown; e.g. the count of sets completed.
  runningKey: number | string
}

function fmtClock(total: number): string {
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

const RING_SIZE = 36
const RING_STROKE = 3
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2
const RING_CIRC = 2 * Math.PI * RING_RADIUS

// A between-set rest countdown, drawn as a small progress ring with the
// clock inside. Restarts whenever runningKey changes; ticks via
// setInterval and cleans up on unmount/change. No external library, no audio.
export function RestTimer({ seconds, runningKey }: RestTimerProps) {
  const [remaining, setRemaining] = useState(seconds)

  useEffect(() => {
    setRemaining(seconds)
    if (seconds <= 0) return
    const id = setInterval(() => {
      setRemaining((r) => (r <= 1 ? 0 : r - 1))
    }, 1000)
    return () => clearInterval(id)
  }, [seconds, runningKey])

  if (remaining <= 0) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-accent/15 px-2.5 py-1 text-xs font-medium text-accent ring-1 ring-accent/30">
        Rest done
      </span>
    )
  }

  const progress = seconds > 0 ? remaining / seconds : 0
  const offset = RING_CIRC * (1 - progress)

  return (
    <span className="inline-flex items-center gap-2 rounded-full bg-yellow/10 py-1 pl-1 pr-2.5 ring-1 ring-yellow/25">
      <svg width={RING_SIZE} height={RING_SIZE} viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`} aria-hidden>
        <circle
          cx={RING_SIZE / 2}
          cy={RING_SIZE / 2}
          r={RING_RADIUS}
          fill="none"
          stroke="currentColor"
          className="text-yellow/20"
          strokeWidth={RING_STROKE}
        />
        <circle
          cx={RING_SIZE / 2}
          cy={RING_SIZE / 2}
          r={RING_RADIUS}
          fill="none"
          stroke="currentColor"
          className="text-yellow"
          strokeWidth={RING_STROKE}
          strokeLinecap="round"
          strokeDasharray={RING_CIRC}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${RING_SIZE / 2} ${RING_SIZE / 2})`}
          style={{ transition: 'stroke-dashoffset 1s linear' }}
        />
      </svg>
      <span className="text-sm font-semibold tabular-nums text-text">{fmtClock(remaining)}</span>
    </span>
  )
}

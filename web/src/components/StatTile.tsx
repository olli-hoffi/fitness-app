import type { ReactNode } from 'react'

interface StatTileProps {
  label: string
  value: ReactNode
  hint?: ReactNode
  // Calm positive accent for good states (streaks, rest days).
  accent?: boolean
  className?: string
}

// A glass grid tile for secondary stats (2-up). Big value, small label, an
// optional hint line.
export function StatTile({ label, value, hint, accent = false, className = '' }: StatTileProps) {
  return (
    <div className={`rounded-2xl p-4 glass ${className}`}>
      <div className="text-xs font-medium uppercase tracking-wide text-muted">{label}</div>
      <div className={`mt-1.5 text-2xl font-bold tracking-tight ${accent ? 'text-accent' : 'text-text'}`}>
        {value}
      </div>
      {hint ? <div className="mt-1 text-xs text-neutral">{hint}</div> : null}
    </div>
  )
}

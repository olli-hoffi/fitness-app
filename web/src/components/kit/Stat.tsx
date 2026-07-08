import type { ReactNode } from 'react'

interface StatProps {
  label: string
  value: ReactNode
  hint?: ReactNode
  // Positive accent for good states (streaks, PRs, rest kept).
  accent?: boolean
  className?: string
}

// A single metric: small label, big tabular value, optional hint. The value
// uses `num` so digits do not jitter as they update.
export function Stat({ label, value, hint, accent = false, className = '' }: StatProps) {
  return (
    <div className={className}>
      <div className="text-label uppercase text-muted">{label}</div>
      <div className={`num mt-1.5 text-data ${accent ? 'text-accent' : 'text-text'}`}>{value}</div>
      {hint ? <div className="mt-1 text-body text-neutral">{hint}</div> : null}
    </div>
  )
}

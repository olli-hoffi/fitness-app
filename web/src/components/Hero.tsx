import type { ReactNode } from 'react'

interface HeroProps {
  // Small label above the big stat.
  label: string
  // The large primary figure (string so callers control formatting).
  stat: ReactNode
  // Optional eyebrow / delta line under the stat.
  eyebrow?: ReactNode
  // Optional right-aligned slot (e.g. a status pill).
  aside?: ReactNode
  // Optional tone for the accent glow behind the number.
  tone?: 'accent' | 'yellow' | 'red'
  className?: string
}

const GLOW: Record<NonNullable<HeroProps['tone']>, string> = {
  accent: 'from-accent/25',
  yellow: 'from-yellow/20',
  red: 'from-red/20',
}

// The premium hero treatment: small label, one large stat, an eyebrow/delta.
// A soft radial glow sits behind the number to give it the fintech feel.
export function Hero({ label, stat, eyebrow, aside, tone = 'accent', className = '' }: HeroProps) {
  return (
    <section className={`relative overflow-hidden rounded-3xl glass-raised p-6 ${className}`}>
      <div
        className={`pointer-events-none absolute -top-16 left-1/2 h-48 w-48 -translate-x-1/2 rounded-full bg-gradient-to-b ${GLOW[tone]} to-transparent blur-2xl`}
        aria-hidden
      />
      <div className="relative">
        <div className="flex items-start justify-between">
          <span className="text-xs font-medium uppercase tracking-wide text-muted">{label}</span>
          {aside ? <div>{aside}</div> : null}
        </div>
        <div className="mt-3 text-5xl font-bold leading-none tracking-tight text-text">{stat}</div>
        {eyebrow ? <div className="mt-3 text-sm text-neutral">{eyebrow}</div> : null}
      </div>
    </section>
  )
}

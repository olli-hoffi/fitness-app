import type { ReactNode } from 'react'

interface GradientBannerProps {
  children: ReactNode
  className?: string
}

// A gradient accent banner card (Caribbean Green -> Mountain Meadow) for the
// one high-emphasis surface on a screen. Text is dark for contrast on the
// bright accent fill.
export function GradientBanner({ children, className = '' }: GradientBannerProps) {
  return (
    <div
      className={`relative overflow-hidden rounded-3xl bg-gradient-to-br from-accent to-accent-2 p-5 text-bg accent-glow ${className}`}
    >
      <div
        className="pointer-events-none absolute -right-8 -top-10 h-40 w-40 rounded-full bg-white/15 blur-2xl"
        aria-hidden
      />
      <div className="relative">{children}</div>
    </div>
  )
}

import type { ReactNode } from 'react'

interface GlassCardProps {
  children: ReactNode
  className?: string
  raised?: boolean
  as?: 'div' | 'section'
}

// The core glass surface: translucent dark-green, soft blur, thin accent edge,
// generous radius. `raised` gives hero panels a bit more presence.
export function GlassCard({ children, className = '', raised = false, as = 'div' }: GlassCardProps) {
  const Tag = as
  return (
    <Tag
      className={`rounded-3xl p-5 ${raised ? 'glass-raised' : 'glass'} ${className}`}
    >
      {children}
    </Tag>
  )
}

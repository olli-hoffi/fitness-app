import type { ReactNode } from 'react'

interface CardProps {
  children: ReactNode
  className?: string
}

// Reskinned to the glass surface. Prop contract (children + className) is
// unchanged so all callers keep working.
export function Card({ children, className = '' }: CardProps) {
  return <div className={`rounded-2xl p-4 glass-1 ${className}`}>{children}</div>
}

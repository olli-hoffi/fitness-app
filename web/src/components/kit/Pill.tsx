import type { ReactNode } from 'react'
import { pillClasses, type PillTone } from './variants'

interface PillProps {
  tone?: PillTone
  children: ReactNode
  className?: string
}

// A small labelled chip. Use `green`/`yellow`/`red` only for readiness state.
export function Pill({ tone = 'neutral', children, className = '' }: PillProps) {
  return <span className={`${pillClasses(tone)} ${className}`}>{children}</span>
}

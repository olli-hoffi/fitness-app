import type { ReactNode } from 'react'

interface ActionCircleProps {
  icon: ReactNode
  label: string
  onClick?: () => void
  // Highlight the primary action with the accent gradient.
  primary?: boolean
  disabled?: boolean
}

// A glassy circular icon button with a small label beneath, like a premium
// banking app's action row. Touch target stays >= 44px (the circle is 56px).
export function ActionCircle({ icon, label, onClick, primary = false, disabled = false }: ActionCircleProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex min-w-0 flex-1 flex-col items-center gap-2 disabled:opacity-40"
    >
      <span
        className={`flex h-14 w-14 items-center justify-center rounded-full text-text transition-transform active:scale-95 ${
          primary
            ? 'bg-gradient-to-br from-accent to-accent-2 text-bg accent-glow'
            : 'glass'
        }`}
      >
        {icon}
      </span>
      <span className="max-w-full truncate text-[11px] font-medium text-neutral">{label}</span>
    </button>
  )
}

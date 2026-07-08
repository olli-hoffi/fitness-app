// Pure class builders for the kit. Keeping the variant -> class map in one
// tested module locks the design contract (the accent gradient, the glass
// tiers, the 44pt minimum touch target) so a redesign of a screen cannot
// silently drift a button off the system.

export type ButtonVariant = 'primary' | 'secondary' | 'ghost'
export type ButtonSize = 'md' | 'lg'

const BUTTON_BASE =
  'inline-flex items-center justify-center gap-2 rounded-2xl font-semibold motion-fast transition-[filter,color,background-color] disabled:pointer-events-none disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50'

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-gradient-to-br from-accent to-accent-2 text-bg accent-glow active:brightness-95',
  secondary: 'glass-1 text-text active:brightness-110',
  ghost: 'text-neutral active:text-text',
}

// min-h-11 = 44px, min-h-14 = 56px.
const BUTTON_SIZES: Record<ButtonSize, string> = {
  md: 'min-h-11 px-4 text-body',
  lg: 'min-h-14 px-6 text-title',
}

export function buttonClasses(
  variant: ButtonVariant = 'primary',
  size: ButtonSize = 'md',
  fullWidth = false,
): string {
  return [BUTTON_BASE, BUTTON_VARIANTS[variant], BUTTON_SIZES[size], fullWidth ? 'w-full' : '']
    .filter(Boolean)
    .join(' ')
}

export type PillTone = 'neutral' | 'accent' | 'green' | 'yellow' | 'red'

const PILL_TONES: Record<PillTone, string> = {
  neutral: 'bg-white/8 text-neutral ring-1 ring-white/10',
  accent: 'bg-accent/15 text-accent ring-1 ring-accent/30',
  green: 'bg-green/15 text-green ring-1 ring-green/30',
  yellow: 'bg-yellow/15 text-yellow ring-1 ring-yellow/30',
  red: 'bg-red/15 text-red ring-1 ring-red/30',
}

export function pillClasses(tone: PillTone = 'neutral'): string {
  return `inline-flex items-center rounded-full px-3 py-1 text-label ${PILL_TONES[tone]}`
}

// Week-at-a-glance strip: seven compact day cells (Mon..Sun) showing each
// day's session family as a colored dot and its state as a ring. Today is
// highlighted; tapping any day goes to the plan. With no plan the strip
// renders ghost cells so the structure stays visible.

import type { SessionKind, WeekStripDay } from '../lib/todayUi'

interface WeekStripProps {
  days: WeekStripDay[]
  onSelect?: () => void
}

// Dot color per session family, from the brand sheet.
const KIND_DOT: Record<SessionKind, string> = {
  strength: 'bg-accent',
  run: 'bg-accent-2',
  skill: 'bg-yellow',
  mobility: 'bg-neutral',
  rest: 'bg-stone/70',
  other: 'bg-mint',
}

const KIND_NAME: Record<SessionKind, string> = {
  strength: 'strength',
  run: 'run',
  skill: 'skill',
  mobility: 'mobility',
  rest: 'rest',
  other: 'session',
}

function ringClass(day: WeekStripDay): string {
  if (day.isToday) return 'border-2 border-accent accent-glow'
  switch (day.state) {
    case 'done':
      return 'border border-accent/70 bg-accent/10'
    case 'planned':
      return 'border border-white/12'
    case 'rest':
      return 'border border-dashed border-white/12'
    default:
      // empty ghost cell
      return 'border border-dashed border-white/8'
  }
}

function CellBody({ day }: { day: WeekStripDay }) {
  if (day.state === 'done') {
    // A small check replaces the dot once the session is logged.
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.4}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-3.5 w-3.5 text-accent"
        aria-hidden
      >
        <path d="M20 6 9 17l-5-5" />
      </svg>
    )
  }
  if (day.kind === null) {
    return <span className="h-1.5 w-1.5 rounded-full bg-white/10" aria-hidden />
  }
  return <span className={`h-2 w-2 rounded-full ${KIND_DOT[day.kind]}`} aria-hidden />
}

export function WeekStrip({ days, onSelect }: WeekStripProps) {
  return (
    <div className="grid grid-cols-7 gap-1">
      {days.map((day, i) => {
        const label = day.kind
          ? `${day.letter}: ${day.title ?? KIND_NAME[day.kind]}${day.state === 'done' ? ', done' : ''}${day.isToday ? ', today' : ''}`
          : `${day.letter}: no plan`
        return (
          <button
            key={day.date ?? `ghost-${i}`}
            type="button"
            onClick={onSelect}
            disabled={!onSelect}
            aria-label={label}
            className="flex min-h-[44px] flex-col items-center gap-1.5 py-1"
          >
            <span
              className={`text-[10px] font-semibold uppercase ${
                day.isToday ? 'text-accent' : 'text-muted'
              }`}
            >
              {day.letter}
            </span>
            <span
              className={`flex h-8 w-8 items-center justify-center rounded-full ${ringClass(day)}`}
            >
              <CellBody day={day} />
            </span>
          </button>
        )
      })}
    </div>
  )
}

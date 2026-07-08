// Shared onboarding input primitives. Large touch targets (h-12 minimum),
// dark theme tokens from index.css. Kept dumb: value + onChange, no
// knowledge of the draft shape.

interface ChoiceOption {
  value: string
  label: string
  hint?: string
}

interface ChoiceGridProps {
  options: ChoiceOption[]
  value: string | null | undefined
  onChange: (value: string) => void
  columns?: 1 | 2
}

export function ChoiceGrid({ options, value, onChange, columns = 1 }: ChoiceGridProps) {
  return (
    <div className={`grid gap-2 ${columns === 2 ? 'grid-cols-2' : 'grid-cols-1'}`}>
      {options.map((opt) => {
        const active = opt.value === value
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`flex min-h-12 flex-col items-start justify-center rounded-2xl border px-4 py-2 text-left transition-colors ${
              active
                ? 'border-accent/60 bg-gradient-to-br from-accent/25 to-accent-2/15 text-text accent-glow'
                : 'glass text-text'
            }`}
          >
            <span className="text-sm font-medium">{opt.label}</span>
            {opt.hint ? <span className="text-xs text-neutral">{opt.hint}</span> : null}
          </button>
        )
      })}
    </div>
  )
}

interface SliderProps {
  value: number
  min: number
  max: number
  step?: number
  onChange: (value: number) => void
  onBlurCommit?: () => void
  leftLabel?: string
  rightLabel?: string
}

export function Slider({
  value,
  min,
  max,
  step = 1,
  onChange,
  onBlurCommit,
  leftLabel,
  rightLabel,
}: SliderProps) {
  return (
    <div className="w-full">
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        onMouseUp={onBlurCommit}
        onTouchEnd={onBlurCommit}
        className="h-12 w-full accent-accent"
      />
      {leftLabel || rightLabel ? (
        <div className="flex justify-between text-xs text-neutral">
          <span>{leftLabel}</span>
          <span>{rightLabel}</span>
        </div>
      ) : null}
    </div>
  )
}

interface NumberFieldProps {
  label: string
  value: number | null | undefined
  onChange: (value: number | null) => void
  onBlurCommit?: () => void
  step?: number
  min?: number
  placeholder?: string
  suffix?: string
}

export function NumberField({
  label,
  value,
  onChange,
  onBlurCommit,
  step = 1,
  min,
  placeholder,
  suffix,
}: NumberFieldProps) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm text-neutral">{label}</span>
      <div className="flex items-center gap-2">
        <input
          type="number"
          inputMode="decimal"
          step={step}
          min={min}
          placeholder={placeholder}
          value={value ?? ''}
          onChange={(e) => {
            const raw = e.target.value
            onChange(raw === '' ? null : Number(raw))
          }}
          onBlur={onBlurCommit}
          className="h-12 w-full rounded-2xl border border-accent-2/20 bg-surface/70 px-4 text-text outline-none focus:border-accent/50"
        />
        {suffix ? <span className="text-sm text-neutral">{suffix}</span> : null}
      </div>
    </label>
  )
}

const ALL_DAYS = [
  { value: 'mon', label: 'M' },
  { value: 'tue', label: 'T' },
  { value: 'wed', label: 'W' },
  { value: 'thu', label: 'T' },
  { value: 'fri', label: 'F' },
  { value: 'sat', label: 'S' },
  { value: 'sun', label: 'S' },
]

interface DayPickerProps {
  value: string[]
  onChange: (value: string[]) => void
  multi?: boolean
}

export function DayPicker({ value, onChange, multi = true }: DayPickerProps) {
  const toggle = (day: string) => {
    if (multi) {
      onChange(value.includes(day) ? value.filter((d) => d !== day) : [...value, day])
    } else {
      onChange([day])
    }
  }

  return (
    <div className="flex gap-2">
      {ALL_DAYS.map((day) => {
        const active = value.includes(day.value)
        return (
          <button
            key={day.value}
            type="button"
            onClick={() => toggle(day.value)}
            className={`flex h-12 w-12 items-center justify-center rounded-full border text-sm font-medium ${
              active
                ? 'border-accent/60 bg-gradient-to-br from-accent to-accent-2 text-bg accent-glow'
                : 'glass text-neutral'
            }`}
          >
            {day.label}
          </button>
        )
      })}
    </div>
  )
}

interface CheckListOption {
  value: string
  label: string
  hint?: string
}

interface CheckListProps {
  options: CheckListOption[]
  value: string[]
  onChange: (value: string[]) => void
}

export function CheckList({ options, value, onChange }: CheckListProps) {
  const toggle = (v: string) => {
    onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v])
  }

  return (
    <div className="flex flex-col gap-2">
      {options.map((opt) => {
        const active = value.includes(opt.value)
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => toggle(opt.value)}
            className={`flex min-h-12 items-center justify-between rounded-2xl border px-4 py-2 text-left transition-colors ${
              active
                ? 'border-accent/60 bg-gradient-to-br from-accent/25 to-accent-2/15 text-text'
                : 'glass text-text'
            }`}
          >
            <span className="flex flex-col">
              <span className="text-sm font-medium">{opt.label}</span>
              {opt.hint ? <span className="text-xs text-neutral">{opt.hint}</span> : null}
            </span>
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${
                active ? 'border-accent bg-accent text-bg' : 'border-white/20'
              }`}
            >
              {active ? '✓' : ''}
            </span>
          </button>
        )
      })}
    </div>
  )
}

interface TextAreaProps {
  label?: string
  value: string
  onChange: (value: string) => void
  onBlurCommit?: () => void
  placeholder?: string
  rows?: number
}

export function TextArea({ label, value, onChange, onBlurCommit, placeholder, rows = 3 }: TextAreaProps) {
  return (
    <label className="block">
      {label ? <span className="mb-1 block text-sm text-neutral">{label}</span> : null}
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlurCommit}
        placeholder={placeholder}
        rows={rows}
        className="w-full rounded-2xl border border-accent-2/20 bg-surface/70 px-4 py-3 text-text outline-none focus:border-accent/50"
      />
    </label>
  )
}

interface Segment<T extends string> {
  value: T
  label: string
}

interface SegmentedControlProps<T extends string> {
  segments: Segment<T>[]
  value: T
  onChange: (value: T) => void
  className?: string
}

// A pill-track selector: the active segment carries the accent gradient. Used
// for the Progress sub-tabs and any small either/or switch.
export function SegmentedControl<T extends string>({
  segments,
  value,
  onChange,
  className = '',
}: SegmentedControlProps<T>) {
  return (
    <div className={`glass-1 flex gap-1 rounded-pill p-1 ${className}`}>
      {segments.map((seg) => {
        const active = seg.value === value
        return (
          <button
            key={seg.value}
            type="button"
            onClick={() => onChange(seg.value)}
            className={`min-h-11 flex-1 rounded-pill px-3 text-label motion-fast transition-colors ${
              active ? 'bg-gradient-to-br from-accent to-accent-2 text-bg' : 'text-neutral'
            }`}
          >
            {seg.label}
          </button>
        )
      })}
    </div>
  )
}

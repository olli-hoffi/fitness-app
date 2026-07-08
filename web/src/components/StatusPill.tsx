type ReadinessStatus = 'green' | 'yellow' | 'red'

interface StatusPillProps {
  status: ReadinessStatus
  label?: string
}

const STATUS_STYLES: Record<ReadinessStatus, string> = {
  green: 'bg-green/15 text-green ring-1 ring-green/30',
  yellow: 'bg-yellow/15 text-yellow ring-1 ring-yellow/30',
  red: 'bg-red/15 text-red ring-1 ring-red/30',
}

const STATUS_LABELS: Record<ReadinessStatus, string> = {
  green: 'Green',
  yellow: 'Yellow',
  red: 'Red',
}

export function StatusPill({ status, label }: StatusPillProps) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-medium ${STATUS_STYLES[status]}`}
    >
      {label ?? STATUS_LABELS[status]}
    </span>
  )
}

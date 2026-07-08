// Formatting helpers shared by the fitness OS screens. Metric units only.

/** 270 -> "4:30/km" */
export function fmtPace(secPerKm: number): string {
  const rounded = Math.round(secPerKm)
  const minutes = Math.floor(rounded / 60)
  const seconds = rounded % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}/km`
}

/** 45 -> "45 min", 90 -> "1h 30", 60 -> "1h" */
export function fmtDuration(min: number): string {
  const rounded = Math.round(min)
  if (rounded < 60) {
    return `${rounded} min`
  }
  const hours = Math.floor(rounded / 60)
  const minutes = rounded % 60
  return minutes === 0 ? `${hours}h` : `${hours}h ${minutes}`
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
]

/** "2026-07-02" -> "Thu 2 Jul" */
export function fmtDate(iso: string): string {
  const date = new Date(`${iso}T00:00:00`)
  const weekday = WEEKDAYS[date.getDay()]
  const day = date.getDate()
  const month = MONTHS[date.getMonth()]
  return `${weekday} ${day} ${month}`
}

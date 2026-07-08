import { barPercent } from '../lib/nutritionUi'

interface MacroBarsProps {
  totals: { kcal: number; proteinG: number; carbsG: number; fatG: number }
  targets: { kcal: number; proteinG: number; carbsG: number; fatG: number }
}

interface BarSpec {
  key: 'kcal' | 'proteinG' | 'carbsG' | 'fatG'
  label: string
  suffix: string
}

const BARS: BarSpec[] = [
  { key: 'kcal', label: 'Calories', suffix: 'kcal' },
  { key: 'proteinG', label: 'Protein', suffix: 'g' },
  { key: 'carbsG', label: 'Carbs', suffix: 'g' },
  { key: 'fatG', label: 'Fat', suffix: 'g' },
]

function MacroBar({ spec, value, target }: { spec: BarSpec; value: number; target: number }) {
  const pct = barPercent(value, target)
  const over = target > 0 && value > target
  return (
    <div>
      <div className="flex items-baseline justify-between text-sm">
        <span className="font-medium text-text">{spec.label}</span>
        <span className="text-neutral">
          {Math.round(value)} / {Math.round(target)} {spec.suffix}
        </span>
      </div>
      <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-white/10">
        <div
          className={`h-full rounded-full ${over ? 'bg-yellow' : 'bg-gradient-to-r from-accent to-accent-2'}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}

export function MacroBars({ totals, targets }: MacroBarsProps) {
  return (
    <div className="space-y-3.5 rounded-3xl p-4 glass">
      {BARS.map((spec) => (
        <MacroBar
          key={spec.key}
          spec={spec}
          value={totals[spec.key] ?? 0}
          target={targets[spec.key] ?? 0}
        />
      ))}
    </div>
  )
}

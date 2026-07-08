import { ChoiceGrid, NumberField, Slider } from '../../../components/inputs'
import type { StepProps } from '../steps'

const STRENGTH_LEVEL_OPTIONS = [
  { value: 'beginner', label: 'Beginner' },
  { value: 'intermediate', label: 'Intermediate' },
  { value: 'advanced', label: 'Advanced' },
]

// Must match api/interpreter.py DOMAINS exactly.
const DOMAINS: Array<{ key: string; label: string }> = [
  { key: 'strength', label: 'Strength' },
  { key: 'hypertrophyOrPhysique', label: 'Hypertrophy / physique' },
  { key: 'runningEndurance', label: 'Running endurance' },
  { key: 'speedOrPower', label: 'Speed / power' },
  { key: 'mobility', label: 'Mobility' },
  { key: 'calisthenicsSkill', label: 'Calisthenics skill' },
  { key: 'recovery', label: 'Recovery' },
  { key: 'nutritionConsistency', label: 'Nutrition consistency' },
  { key: 'bodyMaintenance', label: 'Body maintenance' },
]

interface RunBenchmark {
  distanceKm: number
  seconds: number
}

export function Benchmarks({ draft, setField, commit }: StepProps) {
  const runBenchmark = (draft.runBenchmark as RunBenchmark | null) ?? null
  const perDomainLevels = (draft.perDomainLevels as Record<string, number>) ?? {}

  const setBenchmarkField = (key: keyof RunBenchmark, value: number) => {
    setField('runBenchmark', {
      distanceKm: runBenchmark?.distanceKm ?? 0,
      seconds: runBenchmark?.seconds ?? 0,
      [key]: value,
    })
  }

  const setDomainLevel = (domain: string, level: number) => {
    setField('perDomainLevels', { ...perDomainLevels, [domain]: level })
  }

  return (
    <div className="flex flex-col gap-5">
      <p className="text-sm text-neutral">
        Optional but helpful: a recent run time and your strength level sharpen the plan.
      </p>

      <div className="flex flex-col gap-3">
        <span className="text-sm font-medium">Recent run benchmark (optional)</span>
        <NumberField
          label="Distance"
          value={runBenchmark?.distanceKm ?? null}
          onChange={(v) => setBenchmarkField('distanceKm', v ?? 0)}
          onBlurCommit={commit}
          step={0.1}
          suffix="km"
        />
        <NumberField
          label="Time"
          value={runBenchmark?.seconds ?? null}
          onChange={(v) => setBenchmarkField('seconds', v ?? 0)}
          onBlurCommit={commit}
          step={1}
          suffix="seconds"
        />
      </div>

      <div>
        <span className="mb-2 block text-sm font-medium">Strength level</span>
        <ChoiceGrid
          options={STRENGTH_LEVEL_OPTIONS}
          value={(draft.strengthLevel as string) ?? null}
          onChange={(v) => {
            setField('strengthLevel', v)
            commit()
          }}
        />
      </div>

      <div className="flex flex-col gap-4">
        <span className="text-sm font-medium">Rate yourself in each area (1 to 5)</span>
        {DOMAINS.map((domain) => (
          <div key={domain.key}>
            <span className="mb-1 block text-sm text-neutral">{domain.label}</span>
            <Slider
              value={perDomainLevels[domain.key] ?? 2}
              min={1}
              max={5}
              step={1}
              onChange={(v) => setDomainLevel(domain.key, v)}
              onBlurCommit={commit}
              leftLabel="New to it"
              rightLabel="Very experienced"
            />
          </div>
        ))}
      </div>
    </div>
  )
}

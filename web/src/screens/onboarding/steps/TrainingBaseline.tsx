import { ChoiceGrid, NumberField } from '../../../components/inputs'
import type { StepProps } from '../steps'

const CONSISTENCY_OPTIONS = [
  { value: 'steady', label: 'Steady', hint: 'Training regularly for a while' },
  { value: 'patchy', label: 'Patchy', hint: 'On and off' },
  { value: 'restarting', label: 'Restarting', hint: 'Coming back after a gap' },
]

export function TrainingBaseline({ draft, setField, commit }: StepProps) {
  return (
    <div className="flex flex-col gap-5">
      <p className="text-sm text-neutral">Tell us about your training over the last month.</p>

      <NumberField
        label="Weekly cardio hours"
        value={(draft.weeklyCardioHours as number) ?? null}
        onChange={(v) => setField('weeklyCardioHours', v ?? 0)}
        onBlurCommit={commit}
        step={0.5}
        min={0}
        suffix="h"
      />

      <NumberField
        label="Weekly strength hours"
        value={(draft.weeklyStrengthHours as number) ?? null}
        onChange={(v) => setField('weeklyStrengthHours', v ?? 0)}
        onBlurCommit={commit}
        step={0.5}
        min={0}
        suffix="h"
      />

      <NumberField
        label="Sessions per week, recently"
        value={(draft.sessionsPerWeekRecent as number) ?? null}
        onChange={(v) => setField('sessionsPerWeekRecent', v ?? 0)}
        onBlurCommit={commit}
        step={1}
        min={0}
      />

      <div>
        <span className="mb-2 block text-sm font-medium">How consistent has it been?</span>
        <ChoiceGrid
          options={CONSISTENCY_OPTIONS}
          value={(draft.consistency as string) ?? null}
          onChange={(v) => {
            setField('consistency', v)
            commit()
          }}
        />
      </div>
    </div>
  )
}

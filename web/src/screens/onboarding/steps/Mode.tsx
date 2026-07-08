import { ChoiceGrid } from '../../../components/inputs'
import type { StepProps } from '../steps'

const MODE_OPTIONS = [
  { value: 'hybrid', label: 'Hybrid', hint: 'Mix of running and strength' },
  { value: 'running-event', label: 'Running, training for an event' },
  { value: 'running-base', label: 'Running, building a base' },
  { value: 'strength', label: 'Strength' },
  { value: 'calisthenics-skill', label: 'Calisthenics skill', hint: 'Muscle-up, handstand, lever' },
  { value: 'body-composition', label: 'Body composition', hint: 'Fat loss or muscle gain focus' },
  { value: 'recovery', label: 'Recovery', hint: 'Coming back from a break or injury' },
  { value: 'maintenance', label: 'Maintenance', hint: 'Keep what you have, low pressure' },
]

export function Mode({ draft, setField, commit }: StepProps) {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-neutral">What is the main focus of your training right now?</p>
      <ChoiceGrid
        options={MODE_OPTIONS}
        value={(draft.primaryMode as string) ?? null}
        onChange={(v) => {
          setField('primaryMode', v)
          commit()
        }}
      />
    </div>
  )
}

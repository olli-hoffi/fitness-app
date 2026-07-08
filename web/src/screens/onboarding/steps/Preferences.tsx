import { ChoiceGrid, CheckList } from '../../../components/inputs'
import type { StepProps } from '../steps'

const ACTIVITY_OPTIONS = [
  { value: 'running', label: 'Running' },
  { value: 'strength-training', label: 'Strength training' },
  { value: 'calisthenics', label: 'Calisthenics' },
  { value: 'cycling', label: 'Cycling' },
  { value: 'swimming', label: 'Swimming' },
  { value: 'mobility-work', label: 'Mobility work' },
  { value: 'group-classes', label: 'Group classes' },
  { value: 'long-slow-cardio', label: 'Long slow cardio' },
  { value: 'high-intensity-intervals', label: 'High intensity intervals' },
]

export function Preferences({ draft, setField, commit }: StepProps) {
  return (
    <div className="flex flex-col gap-5">
      <p className="text-sm text-neutral">Last step. This shapes how the plan is written, not what it contains.</p>

      <div>
        <span className="mb-2 block text-sm font-medium">What do you enjoy?</span>
        <CheckList
          options={ACTIVITY_OPTIONS}
          value={(draft.enjoys as string[]) ?? []}
          onChange={(v) => {
            setField('enjoys', v)
            commit()
          }}
        />
      </div>

      <div>
        <span className="mb-2 block text-sm font-medium">What do you want to avoid?</span>
        <CheckList
          options={ACTIVITY_OPTIONS}
          value={(draft.avoids as string[]) ?? []}
          onChange={(v) => {
            setField('avoids', v)
            commit()
          }}
        />
      </div>

      <div>
        <span className="mb-2 block text-sm font-medium">Coaching style</span>
        <ChoiceGrid
          options={[
            { value: 'terse', label: 'Terse', hint: 'Just tell me what to do' },
            { value: 'explaining', label: 'Explaining', hint: 'Tell me why too' },
          ]}
          value={(draft.coachingStyle as string) ?? null}
          onChange={(v) => {
            setField('coachingStyle', v)
            commit()
          }}
        />
      </div>

      <div>
        <span className="mb-2 block text-sm font-medium">How do you feel about metrics?</span>
        <ChoiceGrid
          options={[
            { value: 'loves-data', label: 'Loves data' },
            { value: 'neutral', label: 'Neutral' },
            { value: 'keep-it-light', label: 'Keep it light' },
          ]}
          value={(draft.metricsSensitivity as string) ?? null}
          onChange={(v) => {
            setField('metricsSensitivity', v)
            commit()
          }}
        />
      </div>
    </div>
  )
}

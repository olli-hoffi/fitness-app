import { ChoiceGrid, CheckList, TextArea } from '../../../components/inputs'
import type { StepProps } from '../steps'

const EQUIPMENT_OPTIONS = [
  { value: 'none', label: 'None (bodyweight only)' },
  { value: 'pull-up-bar', label: 'Pull-up bar' },
  { value: 'rings', label: 'Rings' },
  { value: 'parallettes', label: 'Parallettes' },
  { value: 'dumbbells', label: 'Dumbbells' },
  { value: 'barbell', label: 'Barbell' },
  { value: 'kettlebell', label: 'Kettlebell' },
  { value: 'bench', label: 'Bench' },
  { value: 'rack', label: 'Rack' },
  { value: 'bands', label: 'Bands' },
  { value: 'wall', label: 'Wall (for handstand work)' },
  { value: 'cable-machine', label: 'Cable machine' },
  { value: 'treadmill-or-outdoors', label: 'Treadmill or outdoor running' },
]

export function Environment({ draft, setField, commit }: StepProps) {
  return (
    <div className="flex flex-col gap-5">
      <TextArea
        label="Where do you train?"
        value={(draft.gymType as string) ?? ''}
        onChange={(v) => setField('gymType', v)}
        onBlurCommit={commit}
        placeholder="e.g. home, commercial gym, calisthenics park"
        rows={2}
      />

      <div>
        <span className="mb-2 block text-sm font-medium">Equipment available</span>
        <CheckList
          options={EQUIPMENT_OPTIONS}
          value={(draft.equipment as string[]) ?? []}
          onChange={(v) => {
            setField('equipment', v)
            commit()
          }}
        />
      </div>

      <div>
        <span className="mb-2 block text-sm font-medium">Do you have somewhere to run?</span>
        <ChoiceGrid
          options={[
            { value: 'yes', label: 'Yes' },
            { value: 'no', label: 'No' },
          ]}
          value={draft.runningAccess === true ? 'yes' : 'no'}
          onChange={(v) => {
            setField('runningAccess', v === 'yes')
            commit()
          }}
        />
      </div>
    </div>
  )
}

import { ChoiceGrid, TextArea, CheckList } from '../../../components/inputs'
import type { StepProps } from '../steps'

const PAIN_OPTIONS = [
  { value: 'none', label: 'No pain', hint: 'Feeling clear to train' },
  { value: 'mild', label: 'Mild', hint: 'Some niggle, nothing that stops training' },
  { value: 'concerning', label: 'Concerning', hint: 'Sharp, worsening, or unclear pain' },
]

const AVOID_OPTIONS = [
  { value: 'overhead-pressing', label: 'Overhead pressing' },
  { value: 'deep-knee-flexion', label: 'Deep knee flexion' },
  { value: 'spinal-loading', label: 'Spinal loading' },
  { value: 'high-impact-running', label: 'High impact running' },
  { value: 'wrist-loading', label: 'Wrist loading' },
]

export function Safety({ draft, setField, commit }: StepProps) {
  const painNow = (draft.painNow as string) ?? 'none'
  const avoidMovements = (draft.avoidMovements as string[]) ?? []
  const illness = draft.illness === true

  const showSupportNote = painNow === 'concerning'

  return (
    <div className="flex flex-col gap-5">
      <p className="text-sm text-neutral">
        A quick safety check before we plan anything. This never blocks you, it just shapes the
        first few weeks.
      </p>

      <div>
        <span className="mb-2 block text-sm font-medium">Any pain right now?</span>
        <ChoiceGrid
          options={PAIN_OPTIONS}
          value={painNow}
          onChange={(v) => {
            setField('painNow', v)
            commit()
          }}
        />
      </div>

      {showSupportNote ? (
        <div className="rounded-xl border border-yellow/40 bg-yellow/10 p-4 text-sm text-text">
          Concerning pain is worth getting checked by a doctor or physio before loading it
          further. We will build your first block around it and keep intensity conservative,
          but a professional opinion is the right next step alongside this plan.
        </div>
      ) : null}

      <div>
        <span className="mb-2 block text-sm font-medium">Any current illness?</span>
        <ChoiceGrid
          options={[
            { value: 'no', label: 'No' },
            { value: 'yes', label: 'Yes, currently unwell' },
          ]}
          value={illness ? 'yes' : 'no'}
          onChange={(v) => {
            setField('illness', v === 'yes')
            commit()
          }}
        />
      </div>

      <TextArea
        label="Medical restrictions (optional)"
        value={(draft.medicalRestrictions as string) ?? ''}
        onChange={(v) => setField('medicalRestrictions', v)}
        onBlurCommit={commit}
        placeholder="Anything a coach should know, e.g. previous surgery, condition"
      />

      <div>
        <span className="mb-2 block text-sm font-medium">Movements to avoid (optional)</span>
        <CheckList
          options={AVOID_OPTIONS}
          value={avoidMovements}
          onChange={(v) => {
            setField('avoidMovements', v)
            commit()
          }}
        />
      </div>
    </div>
  )
}

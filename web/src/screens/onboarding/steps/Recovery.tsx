import { ChoiceGrid, CheckList, NumberField, TextArea } from '../../../components/inputs'
import type { StepProps } from '../steps'

const SLEEP_QUALITY_OPTIONS = [
  { value: 'good', label: 'Good' },
  { value: 'okay', label: 'Okay' },
  { value: 'poor', label: 'Poor' },
]

const STRESS_OPTIONS = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
]

const SORENESS_OPTIONS = [
  { value: 'low', label: 'Low', hint: 'Rarely sore' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High', hint: 'Often sore, slow to recover' },
]

const PAIN_STATUS_OPTIONS = [
  { value: 'none', label: 'None' },
  { value: 'mild', label: 'Mild' },
  { value: 'concerning', label: 'Concerning' },
]

const PRACTICE_OPTIONS = [
  { value: 'stretching', label: 'Stretching' },
  { value: 'foam-rolling', label: 'Foam rolling' },
  { value: 'sauna', label: 'Sauna' },
  { value: 'cold-exposure', label: 'Cold exposure' },
  { value: 'massage', label: 'Massage' },
  { value: 'yoga', label: 'Yoga' },
  { value: 'walking', label: 'Walking' },
]

export function Recovery({ draft, setField, commit }: StepProps) {
  return (
    <div className="flex flex-col gap-5">
      <p className="text-sm text-neutral">
        Recovery decides how much training you can actually absorb. Answer for a typical week.
      </p>

      <NumberField
        label="Average sleep duration"
        value={(draft.sleepDuration as number) ?? null}
        onChange={(v) => setField('sleepDuration', v ?? 0)}
        onBlurCommit={commit}
        step={0.25}
        min={0}
        suffix="h"
      />

      <div>
        <span className="mb-2 block text-sm font-medium">Sleep quality</span>
        <ChoiceGrid
          options={SLEEP_QUALITY_OPTIONS}
          value={(draft.sleepQuality as string) ?? null}
          onChange={(v) => {
            setField('sleepQuality', v)
            commit()
          }}
        />
      </div>

      <div>
        <span className="mb-2 block text-sm font-medium">Typical stress level</span>
        <ChoiceGrid
          options={STRESS_OPTIONS}
          value={(draft.stressLevel as string) ?? null}
          onChange={(v) => {
            setField('stressLevel', v)
            commit()
          }}
        />
      </div>

      <div>
        <span className="mb-2 block text-sm font-medium">Soreness pattern</span>
        <ChoiceGrid
          options={SORENESS_OPTIONS}
          value={(draft.sorenessPattern as string) ?? null}
          onChange={(v) => {
            setField('sorenessPattern', v)
            commit()
          }}
        />
      </div>

      <div>
        <span className="mb-2 block text-sm font-medium">Current pain status</span>
        <ChoiceGrid
          options={PAIN_STATUS_OPTIONS}
          value={(draft.painStatus as string) ?? null}
          onChange={(v) => {
            setField('painStatus', v)
            commit()
          }}
        />
      </div>

      <div>
        <span className="mb-2 block text-sm font-medium">Do you track HRV?</span>
        <ChoiceGrid
          options={[
            { value: 'yes', label: 'Yes' },
            { value: 'no', label: 'No' },
          ]}
          value={draft.hrvAvailable === true ? 'yes' : 'no'}
          onChange={(v) => {
            setField('hrvAvailable', v === 'yes')
            commit()
          }}
        />
      </div>

      <div>
        <span className="mb-2 block text-sm font-medium">Do you track resting pulse?</span>
        <ChoiceGrid
          options={[
            { value: 'yes', label: 'Yes' },
            { value: 'no', label: 'No' },
          ]}
          value={draft.restingPulseAvailable === true ? 'yes' : 'no'}
          onChange={(v) => {
            setField('restingPulseAvailable', v === 'yes')
            commit()
          }}
        />
      </div>

      <label className="block">
        <span className="mb-1 block text-sm text-neutral">Last deload (optional)</span>
        <input
          type="date"
          value={(draft.lastDeloadISO as string) ?? ''}
          onChange={(e) => setField('lastDeloadISO', e.target.value || null)}
          onBlur={commit}
          className="h-12 w-full rounded-2xl border border-accent-2/20 bg-surface/70 px-4 text-text outline-none focus:border-accent/50"
        />
      </label>

      <TextArea
        label="What tends to break your training plans?"
        value={(draft.planBreakers as string) ?? ''}
        onChange={(v) => setField('planBreakers', v)}
        onBlurCommit={commit}
        placeholder="e.g. work travel, late nights, low motivation on Mondays"
        rows={2}
      />

      <div>
        <span className="mb-2 block text-sm font-medium">Recovery practices you use</span>
        <CheckList
          options={PRACTICE_OPTIONS}
          value={(draft.recoveryPractices as string[]) ?? []}
          onChange={(v) => {
            setField('recoveryPractices', v)
            commit()
          }}
        />
      </div>
    </div>
  )
}

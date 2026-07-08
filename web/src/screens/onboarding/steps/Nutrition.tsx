import { ChoiceGrid, CheckList, NumberField } from '../../../components/inputs'
import type { StepProps } from '../steps'

const PROTEIN_OPTIONS = [
  { value: 'most-days', label: 'Most days' },
  { value: 'sometimes', label: 'Sometimes' },
  { value: 'rarely', label: 'Rarely' },
]

const TRACKING_FRICTION_OPTIONS = [
  { value: 'low', label: 'Low', hint: 'Happy to track meals in detail' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High', hint: 'Prefer minimal tracking' },
]

const RESTRICTION_OPTIONS = [
  { value: 'vegetarian', label: 'Vegetarian' },
  { value: 'vegan', label: 'Vegan' },
  { value: 'lactose-intolerant', label: 'Lactose intolerant' },
  { value: 'gluten-free', label: 'Gluten free' },
  { value: 'nut-allergy', label: 'Nut allergy' },
]

export function Nutrition({ draft, setField, commit }: StepProps) {
  return (
    <div className="flex flex-col gap-5">
      <NumberField
        label="Height"
        value={(draft.heightCm as number) ?? null}
        onChange={(v) => setField('heightCm', v ?? 0)}
        onBlurCommit={commit}
        step={1}
        min={0}
        suffix="cm"
      />

      <NumberField
        label="Weight"
        value={(draft.weightKg as number) ?? null}
        onChange={(v) => setField('weightKg', v ?? 0)}
        onBlurCommit={commit}
        step={0.1}
        min={0}
        suffix="kg"
      />

      <NumberField
        label="Age"
        value={(draft.age as number) ?? null}
        onChange={(v) => setField('age', v ?? 0)}
        onBlurCommit={commit}
        step={1}
        min={0}
      />

      <div>
        <span className="mb-2 block text-sm font-medium">Sex</span>
        <ChoiceGrid
          options={[
            { value: 'male', label: 'Male' },
            { value: 'female', label: 'Female' },
          ]}
          value={(draft.sex as string) ?? null}
          onChange={(v) => {
            setField('sex', v)
            commit()
          }}
        />
      </div>

      <div>
        <span className="mb-2 block text-sm font-medium">How consistent is your protein intake?</span>
        <ChoiceGrid
          options={PROTEIN_OPTIONS}
          value={(draft.proteinConsistency as string) ?? null}
          onChange={(v) => {
            setField('proteinConsistency', v)
            commit()
          }}
        />
      </div>

      <div>
        <span className="mb-2 block text-sm font-medium">Dietary restrictions</span>
        <CheckList
          options={RESTRICTION_OPTIONS}
          value={(draft.restrictions as string[]) ?? []}
          onChange={(v) => {
            setField('restrictions', v)
            commit()
          }}
        />
      </div>

      <div>
        <span className="mb-2 block text-sm font-medium">How much tracking friction is okay?</span>
        <ChoiceGrid
          options={TRACKING_FRICTION_OPTIONS}
          value={(draft.trackingFriction as string) ?? null}
          onChange={(v) => {
            setField('trackingFriction', v)
            commit()
          }}
        />
      </div>
    </div>
  )
}

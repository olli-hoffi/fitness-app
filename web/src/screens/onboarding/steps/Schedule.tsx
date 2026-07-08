import { DayPicker, NumberField } from '../../../components/inputs'
import type { StepProps } from '../steps'

export function Schedule({ draft, setField, commit }: StepProps) {
  const trainingDays = (draft.trainingDays as string[]) ?? []

  return (
    <div className="flex flex-col gap-5">
      <p className="text-sm text-neutral">Which days can you train?</p>

      <div>
        <span className="mb-2 block text-sm font-medium">Training days</span>
        <DayPicker
          value={trainingDays}
          onChange={(v) => {
            setField('trainingDays', v)
            commit()
          }}
        />
      </div>

      <div>
        <span className="mb-2 block text-sm font-medium">Long session day</span>
        <DayPicker
          value={draft.longSessionDay ? [draft.longSessionDay as string] : []}
          onChange={(v) => {
            setField('longSessionDay', v[0] ?? null)
            commit()
          }}
          multi={false}
        />
      </div>

      <div>
        <span className="mb-2 block text-sm font-medium">Rest day</span>
        <DayPicker
          value={draft.restDay ? [draft.restDay as string] : []}
          onChange={(v) => {
            setField('restDay', v[0] ?? null)
            commit()
          }}
          multi={false}
        />
      </div>

      <NumberField
        label="Longest session you can fit"
        value={(draft.maxSessionMinutes as number) ?? null}
        onChange={(v) => setField('maxSessionMinutes', v ?? 60)}
        onBlurCommit={commit}
        step={5}
        min={10}
        suffix="min"
      />

      <label className="block">
        <span className="mb-1 block text-sm text-neutral">Start date</span>
        <input
          type="date"
          value={(draft.startDateISO as string) ?? ''}
          onChange={(e) => setField('startDateISO', e.target.value)}
          onBlur={commit}
          className="h-12 w-full rounded-2xl border border-accent-2/20 bg-surface/70 px-4 text-text outline-none focus:border-accent/50"
        />
      </label>
    </div>
  )
}

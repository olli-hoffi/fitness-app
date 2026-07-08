import { ChoiceGrid, CheckList, NumberField, Slider, TextArea } from '../../../components/inputs'
import type { RunEvent } from '../../../lib/types'
import type { StepProps } from '../steps'

const BODY_COMP_OPTIONS = [
  { value: 'fat-loss', label: 'Fat loss' },
  { value: 'muscle-gain', label: 'Muscle gain' },
  { value: 'maintain', label: 'Maintain' },
]

// Matches the skill trees seeded in content/skills/*.json (skillId field).
const SKILL_OPTIONS = [
  { value: 'muscle-up', label: 'Muscle-up' },
  { value: 'front-lever', label: 'Front lever' },
  { value: 'back-lever', label: 'Back lever' },
  { value: 'handstand', label: 'Handstand' },
  { value: 'handstand-push-up', label: 'Handstand push-up' },
  { value: 'pistol-squat', label: 'Pistol squat' },
  { value: 'l-sit', label: 'L-sit' },
  { value: 'pull-up-line', label: 'Pull-up progression' },
]

export function GoalDetails({ draft, setField, commit }: StepProps) {
  const primaryMode = draft.primaryMode as string | undefined
  const event = (draft.event as RunEvent | null) ?? null
  const includeSkillBlocks = draft.includeSkillBlocks === true

  const setEventField = (key: keyof RunEvent, value: string | number) => {
    const next: RunEvent = {
      dateISO: event?.dateISO ?? '',
      distanceKm: event?.distanceKm ?? 0,
      targetSeconds: event?.targetSeconds ?? 0,
      ...event,
      [key]: value,
    }
    setField('event', next)
  }

  const showEvent = primaryMode === 'running-event'
  const showBodyComp = primaryMode === 'body-composition'
  const showPriorityMix = primaryMode === 'hybrid'

  return (
    <div className="flex flex-col gap-5">
      <TextArea
        label="What is your main goal?"
        value={(draft.mainGoal as string) ?? ''}
        onChange={(v) => setField('mainGoal', v)}
        onBlurCommit={commit}
        placeholder="e.g. Run my first half marathon, get my first muscle-up"
        rows={2}
      />

      {showEvent ? (
        <div className="flex flex-col gap-3">
          <span className="text-sm font-medium">Event details</span>
          <label className="block">
            <span className="mb-1 block text-sm text-neutral">Event date</span>
            <input
              type="date"
              value={event?.dateISO ?? ''}
              onChange={(e) => setEventField('dateISO', e.target.value)}
              onBlur={commit}
              className="h-12 w-full rounded-2xl border border-accent-2/20 bg-surface/70 px-4 text-text outline-none focus:border-accent/50"
            />
          </label>
          <NumberField
            label="Distance"
            value={event?.distanceKm ?? null}
            onChange={(v) => setEventField('distanceKm', v ?? 0)}
            onBlurCommit={commit}
            step={0.1}
            suffix="km"
          />
          <NumberField
            label="Target time"
            value={event?.targetSeconds ?? null}
            onChange={(v) => setEventField('targetSeconds', v ?? 0)}
            onBlurCommit={commit}
            step={1}
            suffix="seconds"
          />
        </div>
      ) : null}

      {showBodyComp ? (
        <div>
          <span className="mb-2 block text-sm font-medium">Body composition goal</span>
          <ChoiceGrid
            options={BODY_COMP_OPTIONS}
            value={(draft.bodyCompositionGoal as string) ?? null}
            onChange={(v) => {
              setField('bodyCompositionGoal', v)
              commit()
            }}
          />
        </div>
      ) : null}

      {showPriorityMix ? (
        <div>
          <span className="mb-2 block text-sm font-medium">Cardio vs strength balance</span>
          <Slider
            value={typeof draft.priorityMix === 'number' ? draft.priorityMix : 50}
            min={0}
            max={100}
            step={5}
            onChange={(v) => setField('priorityMix', v)}
            onBlurCommit={commit}
            leftLabel="All cardio"
            rightLabel="All strength"
          />
        </div>
      ) : null}

      <div>
        <span className="mb-2 block text-sm font-medium">Include skill blocks?</span>
        <p className="mb-2 text-xs text-neutral">
          Add calisthenics skill work (like a muscle-up or handstand) alongside your main focus.
        </p>
        <ChoiceGrid
          options={[
            { value: 'no', label: 'No' },
            { value: 'yes', label: 'Yes' },
          ]}
          value={includeSkillBlocks ? 'yes' : 'no'}
          onChange={(v) => {
            setField('includeSkillBlocks', v === 'yes')
            commit()
          }}
        />
      </div>

      {includeSkillBlocks || primaryMode === 'calisthenics-skill' ? (
        <div>
          <span className="mb-2 block text-sm font-medium">Which skills?</span>
          <CheckList
            options={SKILL_OPTIONS}
            value={(draft.skillTargets as string[]) ?? []}
            onChange={(v) => {
              setField('skillTargets', v)
              commit()
            }}
          />
        </div>
      ) : null}

      <TextArea
        label="What would success look like in 3 months?"
        value={(draft.successDefinition as string) ?? ''}
        onChange={(v) => setField('successDefinition', v)}
        onBlurCommit={commit}
        placeholder="Be specific if you can"
        rows={2}
      />
    </div>
  )
}

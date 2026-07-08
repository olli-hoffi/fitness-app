import { useState } from 'react'
import type { MealPreset } from '../lib/types'
import { sortPresetsByRecent } from '../lib/nutritionUi'
import { NumberField } from './inputs'

export interface MealEntry {
  name: string
  kcal: number
  proteinG: number
  carbsG: number
  fatG: number
}

interface MealQuickAddProps {
  presets: MealPreset[]
  onLog: (meal: MealEntry, fromPresetId?: string) => void
}

const EMPTY: MealEntry = { name: '', kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 }

export function MealQuickAdd({ presets, onLog }: MealQuickAddProps) {
  const [draft, setDraft] = useState<MealEntry>(EMPTY)
  const [showForm, setShowForm] = useState(false)

  const sortedPresets = sortPresetsByRecent(presets)

  const canSubmit = draft.name.trim().length > 0

  function submit() {
    if (!canSubmit) return
    onLog({ ...draft })
    setDraft(EMPTY)
    setShowForm(false)
  }

  function tapPreset(preset: MealPreset) {
    onLog(
      {
        name: preset.name,
        kcal: preset.kcal ?? 0,
        proteinG: preset.proteinG ?? 0,
        carbsG: preset.carbsG ?? 0,
        fatG: preset.fatG ?? 0,
      },
      preset.id,
    )
  }

  return (
    <div className="space-y-3 rounded-3xl p-4 glass">
      <div className="text-sm font-semibold text-text">Log a meal</div>

      {sortedPresets.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {sortedPresets.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => tapPreset(preset)}
              className="flex h-12 items-center rounded-2xl px-4 text-sm text-text glass"
            >
              {preset.name}
            </button>
          ))}
        </div>
      ) : null}

      {!showForm ? (
        <button
          type="button"
          onClick={() => setShowForm(true)}
          className="flex h-12 w-full items-center justify-center rounded-2xl text-sm text-text glass"
        >
          Add a new meal
        </button>
      ) : (
        <div className="space-y-2">
          <label className="block">
            <span className="mb-1 block text-sm text-neutral">Name</span>
            <input
              type="text"
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              placeholder="e.g. Chicken and rice"
              className="h-12 w-full rounded-2xl border border-accent-2/20 bg-surface/70 px-4 text-text outline-none focus:border-accent/50"
            />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <NumberField
              label="Calories"
              value={draft.kcal}
              onChange={(v) => setDraft({ ...draft, kcal: v ?? 0 })}
              suffix="kcal"
            />
            <NumberField
              label="Protein"
              value={draft.proteinG}
              onChange={(v) => setDraft({ ...draft, proteinG: v ?? 0 })}
              suffix="g"
            />
            <NumberField
              label="Carbs"
              value={draft.carbsG}
              onChange={(v) => setDraft({ ...draft, carbsG: v ?? 0 })}
              suffix="g"
            />
            <NumberField
              label="Fat"
              value={draft.fatG}
              onChange={(v) => setDraft({ ...draft, fatG: v ?? 0 })}
              suffix="g"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={submit}
              disabled={!canSubmit}
              className="h-12 flex-1 rounded-2xl bg-gradient-to-br from-accent to-accent-2 text-sm font-semibold text-bg accent-glow disabled:opacity-40"
            >
              Log meal
            </button>
            <button
              type="button"
              onClick={() => {
                setShowForm(false)
                setDraft(EMPTY)
              }}
              className="h-12 flex-1 rounded-2xl text-sm text-text glass"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

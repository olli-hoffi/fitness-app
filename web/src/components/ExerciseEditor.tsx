import { useState } from 'react'
import { api, ApiError } from '../lib/api'
import type { Exercise } from '../lib/types'

const EMPTY: Exercise = {
  id: '',
  name: '',
  domain: '',
  pattern: '',
  targetMuscles: [],
  equipment: [],
  setup: '',
  execution: '',
  commonMistakes: [],
  substitutions: [],
  contraindications: [],
  progressionRule: '',
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function csvToList(value: string): string[] {
  return value
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean)
}

interface ExerciseEditorProps {
  onSaved?: (exercise: Exercise) => void
}

export function ExerciseEditor({ onSaved }: ExerciseEditorProps) {
  const [draft, setDraft] = useState<Exercise>(EMPTY)
  const [equipmentInput, setEquipmentInput] = useState('')
  const [musclesInput, setMusclesInput] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const canSubmit = draft.name.trim().length > 0 && musclesInput.trim().length > 0

  async function submit() {
    if (!canSubmit) return
    setSaving(true)
    setError(null)
    setSaved(false)
    const id = draft.id.trim() || slugify(draft.name)
    const exercise: Exercise = {
      ...draft,
      id,
      equipment: csvToList(equipmentInput),
      targetMuscles: csvToList(musclesInput),
      commonMistakes: csvToList((draft.commonMistakes ?? []).join(',')),
      substitutions: csvToList((draft.substitutions ?? []).join(',')),
      contraindications: csvToList((draft.contraindications ?? []).join(',')),
    }
    try {
      await api.post('/api/content/exercises', exercise)
      setSaved(true)
      onSaved?.(exercise)
      setDraft(EMPTY)
      setEquipmentInput('')
      setMusclesInput('')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save the exercise.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-2 rounded-2xl p-4 glass">
      <div className="text-sm font-semibold text-text">Add an exercise</div>

      <label className="block">
        <span className="mb-1 block text-xs text-neutral">Name</span>
        <input
          type="text"
          value={draft.name}
          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          placeholder="e.g. Bulgarian Split Squat"
          className="h-12 w-full rounded-2xl border border-accent-2/20 bg-surface/70 px-4 text-text outline-none focus:border-accent/50"
        />
      </label>

      <label className="block">
        <span className="mb-1 block text-xs text-neutral">Target muscles (comma separated)</span>
        <input
          type="text"
          value={musclesInput}
          onChange={(e) => setMusclesInput(e.target.value)}
          placeholder="quads, glutes"
          className="h-12 w-full rounded-2xl border border-accent-2/20 bg-surface/70 px-4 text-text outline-none focus:border-accent/50"
        />
      </label>

      <label className="block">
        <span className="mb-1 block text-xs text-neutral">Equipment (comma separated)</span>
        <input
          type="text"
          value={equipmentInput}
          onChange={(e) => setEquipmentInput(e.target.value)}
          placeholder="dumbbell, bench"
          className="h-12 w-full rounded-2xl border border-accent-2/20 bg-surface/70 px-4 text-text outline-none focus:border-accent/50"
        />
      </label>

      <div className="grid grid-cols-2 gap-2">
        <label className="block">
          <span className="mb-1 block text-xs text-neutral">Domain</span>
          <input
            type="text"
            value={draft.domain ?? ''}
            onChange={(e) => setDraft({ ...draft, domain: e.target.value })}
            placeholder="strength"
            className="h-12 w-full rounded-2xl border border-accent-2/20 bg-surface/70 px-4 text-text outline-none focus:border-accent/50"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-neutral">Pattern</span>
          <input
            type="text"
            value={draft.pattern ?? ''}
            onChange={(e) => setDraft({ ...draft, pattern: e.target.value })}
            placeholder="squat"
            className="h-12 w-full rounded-2xl border border-accent-2/20 bg-surface/70 px-4 text-text outline-none focus:border-accent/50"
          />
        </label>
      </div>

      <label className="block">
        <span className="mb-1 block text-xs text-neutral">Setup</span>
        <textarea
          value={draft.setup ?? ''}
          onChange={(e) => setDraft({ ...draft, setup: e.target.value })}
          rows={2}
          className="w-full rounded-2xl border border-accent-2/20 bg-surface/70 px-4 py-3 text-text outline-none focus:border-accent/50"
        />
      </label>

      <label className="block">
        <span className="mb-1 block text-xs text-neutral">Execution</span>
        <textarea
          value={draft.execution ?? ''}
          onChange={(e) => setDraft({ ...draft, execution: e.target.value })}
          rows={2}
          className="w-full rounded-2xl border border-accent-2/20 bg-surface/70 px-4 py-3 text-text outline-none focus:border-accent/50"
        />
      </label>

      <button
        type="button"
        disabled={!canSubmit || saving}
        onClick={submit}
        className="mt-2 flex h-12 w-full items-center justify-center rounded-2xl bg-gradient-to-br from-accent to-accent-2 text-sm font-semibold text-bg accent-glow disabled:opacity-40"
      >
        {saving ? 'Saving...' : 'Save exercise'}
      </button>

      {saved ? <p className="text-xs text-accent">Saved.</p> : null}
      {error ? <p className="text-xs text-red">{error}</p> : null}
    </div>
  )
}

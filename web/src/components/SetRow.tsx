import { useState } from 'react'
import type { WorkoutBlock, WorkoutSet } from '../lib/workoutState'

interface SetRowProps {
  index: number
  set: WorkoutSet
  block: WorkoutBlock
  onToggle: (actual?: Partial<WorkoutSet>) => void
}

// One planned set. Shows the target (reps or hold) and, when known, the value
// logged last time for this movement. Tapping the big control confirms the set;
// the edit affordance opens weight/reps fields to record the actual.
export function SetRow({ index, set, block, onToggle }: SetRowProps) {
  const [editing, setEditing] = useState(false)
  const [weight, setWeight] = useState<number | null>(set.weight ?? block.lastValues?.weight ?? null)
  const [reps, setReps] = useState<number | null>(set.reps ?? block.plannedReps ?? null)

  const target =
    block.plannedTimeSeconds != null
      ? `${block.plannedTimeSeconds}s`
      : block.plannedReps != null
        ? `${block.plannedReps} reps`
        : ''

  const last = block.lastValues
  const lastText = last
    ? [last.weight != null ? `${last.weight} kg` : null, last.reps != null ? `${last.reps}` : null]
        .filter(Boolean)
        .join(' x ')
    : ''

  function confirm() {
    onToggle({ weight: weight ?? undefined, reps: reps ?? undefined })
    setEditing(false)
  }

  return (
    <div
      className={`rounded-2xl border p-3 transition-colors ${
        set.done ? 'border-accent/40 bg-accent/10' : 'border-transparent glass'
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onToggle()}
          className="flex min-h-11 flex-1 items-center gap-3 text-left"
        >
          <span
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
              set.done ? 'bg-gradient-to-br from-accent to-accent-2 text-bg accent-glow' : 'glass text-neutral'
            }`}
          >
            {set.done ? '✓' : index + 1}
          </span>
          <span>
            <span className="block text-sm font-medium text-text">
              {set.done && (set.weight != null || set.reps != null)
                ? [set.weight != null ? `${set.weight} kg` : null, set.reps != null ? `${set.reps} reps` : null]
                    .filter(Boolean)
                    .join(' x ')
                : target || 'Set'}
            </span>
            {lastText ? <span className="block text-xs text-neutral">Last time: {lastText}</span> : null}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setEditing((v) => !v)}
          className="flex h-11 w-11 items-center justify-center rounded-full text-neutral glass"
          aria-label="Edit set"
        >
          ✎
        </button>
      </div>

      {editing ? (
        <div className="mt-3 flex items-end gap-2">
          <label className="flex-1">
            <span className="mb-1 block text-xs text-neutral">Weight (kg)</span>
            <input
              type="number"
              inputMode="decimal"
              step={0.5}
              value={weight ?? ''}
              onChange={(e) => setWeight(e.target.value === '' ? null : Number(e.target.value))}
              className="h-12 w-full rounded-2xl border border-accent-2/20 bg-surface/70 px-3 text-text outline-none focus:border-accent/50"
            />
          </label>
          <label className="flex-1">
            <span className="mb-1 block text-xs text-neutral">Reps</span>
            <input
              type="number"
              inputMode="numeric"
              step={1}
              value={reps ?? ''}
              onChange={(e) => setReps(e.target.value === '' ? null : Number(e.target.value))}
              className="h-12 w-full rounded-2xl border border-accent-2/20 bg-surface/70 px-3 text-text outline-none focus:border-accent/50"
            />
          </label>
          <button
            type="button"
            onClick={confirm}
            className="h-12 rounded-2xl bg-gradient-to-br from-accent to-accent-2 px-4 text-sm font-semibold text-bg accent-glow"
          >
            Save
          </button>
        </div>
      ) : null}
    </div>
  )
}

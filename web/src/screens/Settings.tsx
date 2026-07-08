import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, ApiError } from '../lib/api'
import type { Baseline, HrZone } from '../lib/types'
import { ExerciseEditor } from '../components/ExerciseEditor'

function HrZoneEditor({
  zones,
  onSave,
}: {
  zones: HrZone[]
  onSave: (zones: HrZone[]) => Promise<void>
}) {
  const [draft, setDraft] = useState<HrZone[]>(zones)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    setDraft(zones)
  }, [zones])

  function updateZone(idx: number, patch: Partial<HrZone>) {
    setDraft((prev) => prev.map((z, i) => (i === idx ? { ...z, ...patch } : z)))
    setSaved(false)
  }

  async function save() {
    setSaving(true)
    try {
      await onSave(draft)
      setSaved(true)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="rounded-2xl p-4 glass">
      <div className="text-sm font-semibold text-text">Heart rate zones</div>
      <div className="mt-2 space-y-2">
        {draft.map((zone, idx) => (
          <div key={zone.zone} className="flex items-center gap-2">
            <span className="w-6 text-xs text-neutral">Z{zone.zone}</span>
            <input
              type="number"
              value={zone.lo}
              onChange={(e) => updateZone(idx, { lo: Number(e.target.value) })}
              className="h-10 w-20 rounded-xl border border-accent-2/20 bg-surface/70 px-2 text-sm text-text outline-none focus:border-accent/50"
            />
            <span className="text-xs text-neutral">to</span>
            <input
              type="number"
              value={zone.hi}
              onChange={(e) => updateZone(idx, { hi: Number(e.target.value) })}
              className="h-10 w-20 rounded-xl border border-accent-2/20 bg-surface/70 px-2 text-sm text-text outline-none focus:border-accent/50"
            />
            <span className="text-xs text-neutral">bpm</span>
          </div>
        ))}
      </div>
      <button
        type="button"
        disabled={saving}
        onClick={save}
        className="mt-3 flex h-12 w-full items-center justify-center rounded-2xl bg-gradient-to-br from-accent to-accent-2 text-sm font-semibold text-bg accent-glow disabled:opacity-40"
      >
        {saving ? 'Saving...' : 'Save zones'}
      </button>
      {saved ? <p className="mt-1 text-xs text-accent">Saved.</p> : null}
    </div>
  )
}

export function Settings() {
  const navigate = useNavigate()
  const [baseline, setBaseline] = useState<Baseline | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api
      .get<Baseline>('/api/baseline')
      .then(setBaseline)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Could not load settings.'))
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <div className="p-4 text-neutral">Loading settings...</div>

  return (
    <div className="space-y-4 p-4 pb-28">
      <h1 className="px-1 text-xl font-bold tracking-tight text-text">Settings</h1>

      {error ? <p className="text-sm text-red">{error}</p> : null}

      <div className="rounded-2xl p-4 glass">
        <div className="text-sm font-semibold text-text">Baseline</div>
        <p className="mt-1 text-sm text-neutral">
          {baseline
            ? 'Update your goal, training days, equipment, or nutrition profile by going back through the setup steps. Your answers will be prefilled where possible.'
            : 'You have not set up a plan yet. The setup builds your first week around your goals, schedule, and equipment.'}
        </p>
        <button
          type="button"
          onClick={() => navigate('/onboarding')}
          className={
            baseline
              ? 'mt-3 flex h-12 w-full items-center justify-center rounded-2xl border border-accent-2/25 text-sm text-text glass'
              : 'mt-3 flex h-12 w-full items-center justify-center rounded-2xl bg-gradient-to-br from-accent to-accent-2 text-sm font-semibold text-bg accent-glow'
          }
        >
          {baseline ? 'Edit baseline' : 'Set up my plan'}
        </button>
      </div>

      {baseline ? (
        <HrZoneEditor
          zones={baseline.hrZones ?? []}
          onSave={async (zones) => {
            const updated = await api.patch<Baseline>('/api/baseline', { hrZones: zones })
            setBaseline(updated)
          }}
        />
      ) : null}

      <ExerciseEditor />

      <div className="rounded-2xl p-4 glass">
        <div className="text-sm font-semibold text-text">Data</div>
        <p className="mt-1 text-sm text-neutral">
          All of your data (baseline, plans, logs, nutrition, reviews) is stored as JSON files
          under this app's data folder on this device. Nothing leaves your machine.
        </p>
      </div>
    </div>
  )
}

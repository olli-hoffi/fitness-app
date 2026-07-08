// Editable baseline summary shown right after onboarding completes.
// Renders the interpreted baseline (GET /api/baseline) as three groups:
// Data (what was entered), Interpretation (what the interpreter derived),
// Decision (the first block recommendation). Edits PATCH /api/baseline.
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../../lib/api'
import { Card } from '../../components/Card'
import { NumberField } from '../../components/inputs'
import { fmtPace } from '../../lib/format'
import { PACE_ZONE_ORDER, paceZoneLabel } from '../../lib/planUi'
import type { Baseline } from '../../lib/types'

/** ISO week id (YYYY-Www, Monday start) for the given date, default today. */
export function isoWeekId(date: Date = new Date()): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  const dayNum = d.getUTCDay() || 7
  d.setUTCDate(d.getUTCDate() + 4 - dayNum)
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1))
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7)
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`
}

const DOMAIN_LABELS: Record<string, string> = {
  strength: 'Strength',
  hypertrophyOrPhysique: 'Hypertrophy / physique',
  runningEndurance: 'Running endurance',
  speedOrPower: 'Speed / power',
  mobility: 'Mobility',
  calisthenicsSkill: 'Calisthenics skill',
  recovery: 'Recovery',
  nutritionConsistency: 'Nutrition consistency',
  bodyMaintenance: 'Body maintenance',
}

export function Summary() {
  const navigate = useNavigate()
  const [baseline, setBaseline] = useState<Baseline | null>(null)
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    api
      .get<Baseline>('/api/baseline')
      .then((data) => {
        if (!cancelled) setBaseline(data)
      })
      .catch(() => {
        if (!cancelled) setError('Could not load your baseline.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const patchBaseline = async (patch: Record<string, unknown>) => {
    const updated = await api.patch<Baseline>('/api/baseline', patch)
    setBaseline(updated)
  }

  const handleGenerate = async () => {
    setGenerating(true)
    setError(null)
    try {
      const week = isoWeekId()
      await api.post(`/api/plans/generate?week=${week}`)
      navigate('/plan')
    } catch {
      setError('Could not generate your first week. Try again.')
    } finally {
      setGenerating(false)
    }
  }

  if (loading) {
    return <div className="p-4 text-neutral">Loading your baseline...</div>
  }

  if (!baseline) {
    return <div className="p-4 text-red">{error ?? 'No baseline found.'}</div>
  }

  const nutritionProfile = (baseline.nutritionProfile ?? {}) as Record<string, unknown>
  const recoveryProfile = baseline.recoveryProfile

  return (
    <div className="flex flex-col gap-6 p-4 pb-24">
      <div className="relative overflow-hidden rounded-3xl glass-raised p-6">
        <div
          className="pointer-events-none absolute -top-16 left-1/2 h-48 w-48 -translate-x-1/2 rounded-full bg-gradient-to-b from-accent/25 to-transparent blur-2xl"
          aria-hidden
        />
        <div className="relative">
          <span className="text-xs font-medium uppercase tracking-wide text-muted">Setup complete</span>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-text">Your baseline</h1>
          <p className="mt-2 text-sm text-neutral">
            Here is what we captured and what it means for your training. Edit anything that looks
            off before generating your first week.
          </p>
        </div>
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="text-xs font-medium uppercase tracking-wide text-muted">Data</h2>
        <Card>
          <div className="flex flex-col gap-3">
            <div className="flex justify-between text-sm">
              <span className="text-neutral">Primary mode</span>
              <span>{baseline.primaryMode}</span>
            </div>
            <NumberField
              label="Height (cm)"
              value={(nutritionProfile.heightCm as number) ?? null}
              onChange={(v) => {
                void patchBaseline({
                  nutritionProfile: { ...nutritionProfile, heightCm: v ?? nutritionProfile.heightCm },
                })
              }}
            />
            <NumberField
              label="Weight (kg)"
              value={(nutritionProfile.weightKg as number) ?? null}
              onChange={(v) => {
                void patchBaseline({
                  nutritionProfile: { ...nutritionProfile, weightKg: v ?? nutritionProfile.weightKg },
                })
              }}
              step={0.1}
            />
            <div className="flex justify-between text-sm">
              <span className="text-neutral">Age</span>
              <span>{String(nutritionProfile.age ?? '-')}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-neutral">Training days</span>
              <span>{baseline.capacity.trainingDays.join(', ')}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-neutral">Long session day</span>
              <span>{baseline.capacity.longSessionDay}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-neutral">Rest day</span>
              <span>{baseline.capacity.restDay}</span>
            </div>
          </div>
        </Card>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xs font-medium uppercase tracking-wide text-muted">Interpretation</h2>
        <Card>
          <div className="flex flex-col gap-2">
            <span className="text-xs text-neutral">Domain levels</span>
            {Object.entries(baseline.domains).map(([key, domain]) => (
              <div key={key} className="flex justify-between text-sm">
                <span className="text-neutral">{DOMAIN_LABELS[key] ?? key}</span>
                <span>{domain.level} / 5</span>
              </div>
            ))}
          </div>
        </Card>
        <Card>
          <div className="flex flex-col gap-2">
            <div className="flex justify-between text-sm">
              <span className="text-neutral">Max hard sessions / week</span>
              <span>{baseline.capacity.maxHardSessionsPerWeek}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-neutral">Recovery status</span>
              <span className="capitalize">{recoveryProfile.recoveryStatus}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-neutral">Planning confidence</span>
              <span className="capitalize">{baseline.planningConfidence}</span>
            </div>
          </div>
        </Card>
        {baseline.paceZones ? (
          <Card>
            <span className="mb-2 block text-xs text-neutral">Pace zones</span>
            <div className="flex flex-col gap-2">
              {PACE_ZONE_ORDER.filter(
                (zone) => typeof baseline.paceZones?.[zone] === 'number',
              ).map((zone) => (
                <div key={zone} className="flex justify-between text-sm">
                  <span className="capitalize text-neutral">{paceZoneLabel(zone)}</span>
                  <span>{fmtPace(baseline.paceZones![zone] as number)}</span>
                </div>
              ))}
            </div>
          </Card>
        ) : null}
        {baseline.hrZones?.length ? (
          <Card>
            <span className="mb-2 block text-xs text-neutral">Heart rate zones</span>
            <div className="flex flex-col gap-2">
              {baseline.hrZones.map((z) => (
                <div key={z.zone} className="flex justify-between text-sm">
                  <span className="text-neutral">Zone {z.zone}</span>
                  <span>
                    {z.lo}-{z.hi} bpm
                  </span>
                </div>
              ))}
            </div>
          </Card>
        ) : null}
        <Card>
          <span className="mb-2 block text-xs text-neutral">Nutrition targets</span>
          <div className="flex flex-col gap-2">
            <div className="flex justify-between text-sm">
              <span className="text-neutral">Calories</span>
              <span>{baseline.nutritionTargets.kcal} kcal</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-neutral">Protein</span>
              <span>{baseline.nutritionTargets.proteinG} g</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-neutral">Carbs</span>
              <span>{baseline.nutritionTargets.carbsG} g</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-neutral">Fat</span>
              <span>{baseline.nutritionTargets.fatG} g</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-neutral">Water</span>
              <span>{baseline.nutritionTargets.waterMl} ml</span>
            </div>
          </div>
        </Card>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xs font-medium uppercase tracking-wide text-muted">Decision</h2>
        <Card className="ring-1 ring-accent/25">
          <div className="flex flex-col gap-2 text-sm">
            <span className="text-neutral">First block recommendation</span>
            <span className="font-semibold text-text">
              {baseline.forceBlockType
                ? `${baseline.forceBlockType} (based on safety flags)`
                : 'Standard build block, chosen from your goal and mode'}
            </span>
            {baseline.safetyFlags.length > 0 ? (
              <ul className="mt-2 list-disc pl-4 text-yellow">
                {baseline.safetyFlags.map((flag) => (
                  <li key={flag}>{flag}</li>
                ))}
              </ul>
            ) : null}
          </div>
        </Card>
      </section>

      {error ? (
        <p className="rounded-2xl border border-red/40 bg-red/10 p-3 text-sm text-red">{error}</p>
      ) : null}

      <button
        type="button"
        onClick={handleGenerate}
        disabled={generating}
        className="flex h-12 w-full items-center justify-center rounded-2xl bg-gradient-to-br from-accent to-accent-2 text-sm font-semibold text-bg accent-glow disabled:opacity-50"
      >
        {generating ? 'Generating...' : 'Generate my first week'}
      </button>
    </div>
  )
}

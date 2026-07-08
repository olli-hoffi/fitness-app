import { useState } from 'react'
import { ChoiceGrid, Slider, NumberField } from './inputs'
import { api, ApiError } from '../lib/api'
import type { ReadinessResponse } from '../lib/types'

interface ReadinessCheckFormProps {
  date: string
  // whether the baseline says these biometrics are tracked
  hrvAvailable?: boolean
  restingHrAvailable?: boolean
  onDone: (result: ReadinessResponse) => void
}

const QUALITY = [
  { value: 'good', label: 'Good' },
  { value: 'okay', label: 'Okay' },
  { value: 'poor', label: 'Poor' },
]
const LEVEL = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
]
const PAIN = [
  { value: 'none', label: 'None' },
  { value: 'mild', label: 'Mild' },
  { value: 'concerning', label: 'Concerning' },
]

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <span className="mb-1 block text-sm text-neutral">{label}</span>
      {children}
    </div>
  )
}

// One screen, eight inputs, taps and sliders only. Target: under a minute.
export function ReadinessCheckForm({
  date,
  hrvAvailable,
  restingHrAvailable,
  onDone,
}: ReadinessCheckFormProps) {
  const [sleepHours, setSleepHours] = useState(7.5)
  const [sleepQuality, setSleepQuality] = useState('good')
  const [stress, setStress] = useState('low')
  const [soreness, setSoreness] = useState('low')
  const [pain, setPain] = useState('none')
  const [motivation, setMotivation] = useState(4)
  const [hrv, setHrv] = useState<number | null>(null)
  const [restingHr, setRestingHr] = useState<number | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit() {
    setSubmitting(true)
    setError(null)
    try {
      const result = await api.post<ReadinessResponse>('/api/readiness', {
        date,
        sleepHours,
        sleepQuality,
        stress,
        soreness,
        pain,
        motivation,
        hrv,
        restingHr,
      })
      onDone(result)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save your check-in.')
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-5 rounded-3xl p-5 glass-raised">
      <div>
        <span className="text-xs font-medium uppercase tracking-wide text-muted">Check-in</span>
        <h1 className="mt-1 text-xl font-bold tracking-tight text-text">How are you today?</h1>
        <p className="mt-1 text-sm text-neutral">A quick check-in shapes today's session.</p>
      </div>

      <Field label={`Sleep: ${sleepHours.toFixed(1)} h`}>
        <Slider
          value={sleepHours}
          min={3}
          max={11}
          step={0.5}
          onChange={setSleepHours}
          leftLabel="3h"
          rightLabel="11h"
        />
      </Field>

      <Field label="Sleep quality">
        <ChoiceGrid options={QUALITY} value={sleepQuality} onChange={setSleepQuality} columns={2} />
      </Field>

      <Field label="Stress">
        <ChoiceGrid options={LEVEL} value={stress} onChange={setStress} columns={2} />
      </Field>

      <Field label="Soreness">
        <ChoiceGrid options={LEVEL} value={soreness} onChange={setSoreness} columns={2} />
      </Field>

      <Field label="Pain">
        <ChoiceGrid options={PAIN} value={pain} onChange={setPain} columns={2} />
      </Field>

      <Field label={`Motivation: ${motivation} of 5`}>
        <Slider
          value={motivation}
          min={1}
          max={5}
          step={1}
          onChange={setMotivation}
          leftLabel="Flat"
          rightLabel="Fired up"
        />
      </Field>

      {hrvAvailable ? (
        <NumberField label="HRV (optional)" value={hrv} onChange={setHrv} suffix="ms" />
      ) : null}
      {restingHrAvailable ? (
        <NumberField
          label="Resting heart rate (optional)"
          value={restingHr}
          onChange={setRestingHr}
          suffix="bpm"
        />
      ) : null}

      {error ? (
        <p className="rounded-xl border border-red/40 bg-red/10 p-2 text-sm text-red">{error}</p>
      ) : null}

      <button
        type="button"
        disabled={submitting}
        onClick={submit}
        className="flex h-12 w-full items-center justify-center rounded-2xl bg-gradient-to-br from-accent to-accent-2 text-base font-semibold text-bg accent-glow disabled:opacity-50"
      >
        {submitting ? 'Saving...' : 'See today'}
      </button>
    </div>
  )
}

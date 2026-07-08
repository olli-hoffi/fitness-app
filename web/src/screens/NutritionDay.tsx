import { useEffect, useState } from 'react'
import { api, ApiError } from '../lib/api'
import type { MealPreset, NutritionDay as NutritionDayType, NutritionMeal } from '../lib/types'
import { MacroBars } from '../components/MacroBars'
import { MealQuickAdd, type MealEntry } from '../components/MealQuickAdd'

function todayIso(): string {
  return new Date().toISOString().slice(0, 10)
}

const EMPTY_TOTALS = { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 }

const QUALITY_OPTIONS: Array<{ value: 'good' | 'ok' | 'rough'; label: string }> = [
  { value: 'good', label: 'Good' },
  { value: 'ok', label: 'OK' },
  { value: 'rough', label: 'Rough' },
]

function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) {
    return <p className="text-xs text-neutral">Log weight on a few more days to see a trend.</p>
  }
  const w = 280
  const h = 40
  const min = Math.min(...values)
  const max = Math.max(...values)
  const range = max - min || 1
  const step = w / (values.length - 1)
  const points = values
    .map((v, i) => {
      const x = i * step
      const y = h - ((v - min) / range) * h
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-10 w-full">
      <polyline points={points} fill="none" stroke="#00df81" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function NutritionDay() {
  const [date] = useState(todayIso())
  const [day, setDay] = useState<NutritionDayType | null>(null)
  const [history, setHistory] = useState<NutritionDayType[]>([])
  const [presets, setPresets] = useState<MealPreset[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [savingMealIdx, setSavingMealIdx] = useState<number | null>(null)
  const [weightInput, setWeightInput] = useState('')

  function loadDay(): Promise<NutritionDayType> {
    return api.get<NutritionDayType>(`/api/nutrition/${date}`).catch((err) => {
      if (err instanceof ApiError && err.status === 404) {
        return { date, meals: [] }
      }
      throw err
    })
  }

  function loadHistory(): Promise<NutritionDayType[]> {
    const dates: string[] = []
    const base = new Date(`${date}T00:00:00`)
    for (let i = 13; i >= 0; i--) {
      const d = new Date(base)
      d.setDate(d.getDate() - i)
      dates.push(d.toISOString().slice(0, 10))
    }
    return Promise.all(
      dates.map((d) =>
        api.get<NutritionDayType>(`/api/nutrition/${d}`).catch(() => null),
      ),
    ).then((days) => days.filter((d): d is NutritionDayType => d !== null))
  }

  function reload() {
    setLoading(true)
    Promise.all([loadDay(), loadHistory(), api.get<MealPreset[]>('/api/meal-presets')])
      .then(([d, h, p]) => {
        setDay(d)
        setHistory(h)
        setPresets(p)
        setLoading(false)
      })
      .catch((err) => {
        setError(err instanceof ApiError ? err.message : 'Could not load nutrition.')
        setLoading(false)
      })
  }

  useEffect(() => {
    reload()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (loading) return <div className="p-4 text-neutral">Loading nutrition...</div>
  if (error || !day) {
    return (
      <div className="p-4">
        <p className="text-sm text-neutral">{error ?? 'Nothing to show yet.'}</p>
      </div>
    )
  }

  async function saveDay(patch: Partial<NutritionDayType>) {
    const next: NutritionDayType = { ...(day as NutritionDayType), ...patch }
    const saved = await api.post<NutritionDayType>(`/api/nutrition/${date}`, next)
    setDay(saved)
    return saved
  }

  async function logMeal(meal: MealEntry, fromPresetId?: string) {
    const meals: NutritionMeal[] = [...(day?.meals ?? []), { ...meal }]
    await saveDay({ meals })
    if (fromPresetId) {
      const preset = presets.find((p) => p.id === fromPresetId)
      if (preset) {
        const updated = { ...preset, lastUsed: date }
        await api.post('/api/meal-presets', updated)
        setPresets((prev) => prev.map((p) => (p.id === fromPresetId ? updated : p)))
      }
    }
  }

  async function saveAsPreset(meal: NutritionMeal, idx: number) {
    setSavingMealIdx(idx)
    try {
      const id = `${meal.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()}`
      const preset: MealPreset = {
        id,
        name: meal.name,
        kcal: meal.kcal,
        proteinG: meal.proteinG,
        carbsG: meal.carbsG,
        fatG: meal.fatG,
        lastUsed: date,
      }
      await api.post('/api/meal-presets', preset)
      setPresets((prev) => [...prev, preset])
    } finally {
      setSavingMealIdx(null)
    }
  }

  async function logWeight() {
    const value = Number(weightInput)
    if (!weightInput || Number.isNaN(value)) return
    await saveDay({ weightKg: value })
    setWeightInput('')
    loadHistory().then(setHistory)
  }

  async function bump(field: 'waterMl' | 'alcoholUnits', delta: number) {
    const current = day?.[field] ?? 0
    const next = Math.max(0, (typeof current === 'number' ? current : 0) + delta)
    await saveDay({ [field]: next } as Partial<NutritionDayType>)
  }

  async function setQuality(value: 'good' | 'ok' | 'rough') {
    await saveDay({ dayQuality: day?.dayQuality === value ? null : value })
  }

  const totals = day.totals ?? EMPTY_TOTALS
  const targets = day.targetsSnapshot ?? { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0, waterMl: 0 }
  const meals = day.meals ?? []
  const weightHistory = history
    .filter((d) => typeof d.weightKg === 'number')
    .map((d) => d.weightKg as number)

  return (
    <div className="space-y-3 p-4 pb-28">
      <h1 className="px-1 text-xl font-bold tracking-tight text-text">Food</h1>

      <MacroBars totals={totals} targets={targets} />

      <div className="rounded-3xl p-4 glass">
        <div className="text-sm font-semibold text-text">Water</div>
        <div className="mt-2 flex items-center justify-between">
          <button
            type="button"
            onClick={() => bump('waterMl', -250)}
            className="flex h-12 w-12 items-center justify-center rounded-full text-lg text-text glass"
          >
            −
          </button>
          <span className="text-base font-semibold text-text">{day.waterMl ?? 0} ml</span>
          <button
            type="button"
            onClick={() => bump('waterMl', 250)}
            className="flex h-12 w-12 items-center justify-center rounded-full text-lg text-bg bg-gradient-to-br from-accent to-accent-2 accent-glow"
          >
            +
          </button>
        </div>
        {targets.waterMl ? (
          <p className="mt-1 text-xs text-neutral">Target: {targets.waterMl} ml</p>
        ) : null}
      </div>

      <div className="rounded-3xl p-4 glass">
        <div className="text-sm font-semibold text-text">Alcohol</div>
        <div className="mt-2 flex items-center justify-between">
          <button
            type="button"
            onClick={() => bump('alcoholUnits', -1)}
            className="flex h-12 w-12 items-center justify-center rounded-full text-lg text-text glass"
          >
            −
          </button>
          <span className="text-base font-semibold text-text">{day.alcoholUnits ?? 0} units</span>
          <button
            type="button"
            onClick={() => bump('alcoholUnits', 1)}
            className="flex h-12 w-12 items-center justify-center rounded-full text-lg text-bg bg-gradient-to-br from-accent to-accent-2 accent-glow"
          >
            +
          </button>
        </div>
      </div>

      {meals.length > 0 ? (
        <div className="space-y-2">
          {meals.map((meal, idx) => (
            <div key={`${meal.name}-${idx}`} className="rounded-2xl p-4 glass">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-text">{meal.name}</span>
                <span className="text-xs text-neutral">{meal.kcal ?? 0} kcal</span>
              </div>
              <div className="mt-1 text-xs text-neutral">
                P {meal.proteinG ?? 0}g · C {meal.carbsG ?? 0}g · F {meal.fatG ?? 0}g
              </div>
              <button
                type="button"
                onClick={() => saveAsPreset(meal, idx)}
                disabled={savingMealIdx === idx}
                className="mt-2 text-xs text-accent underline underline-offset-2 disabled:opacity-40"
              >
                {savingMealIdx === idx ? 'Saving...' : 'Save as preset'}
              </button>
            </div>
          ))}
        </div>
      ) : null}

      <MealQuickAdd presets={presets} onLog={logMeal} />

      <div className="rounded-3xl p-4 glass">
        <div className="text-sm font-semibold text-text">Bodyweight</div>
        <div className="mt-2 flex gap-2">
          <input
            type="number"
            inputMode="decimal"
            step={0.1}
            value={weightInput}
            onChange={(e) => setWeightInput(e.target.value)}
            placeholder={day.weightKg ? String(day.weightKg) : 'kg'}
            className="h-12 flex-1 rounded-2xl border border-accent-2/20 bg-surface/70 px-4 text-text outline-none focus:border-accent/50"
          />
          <button
            type="button"
            onClick={logWeight}
            className="h-12 rounded-2xl bg-gradient-to-br from-accent to-accent-2 px-4 text-sm font-semibold text-bg accent-glow"
          >
            Log
          </button>
        </div>
        <div className="mt-3">
          <Sparkline values={weightHistory} />
        </div>
      </div>

      <div className="rounded-3xl p-4 glass">
        <div className="text-sm font-semibold text-text">How did today feel</div>
        <div className="mt-2 flex gap-2">
          {QUALITY_OPTIONS.map((opt) => {
            const active = day.dayQuality === opt.value
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setQuality(opt.value)}
                className={`h-12 flex-1 rounded-2xl border text-sm ${
                  active
                    ? 'border-accent/60 bg-gradient-to-br from-accent/25 to-accent-2/15 text-text'
                    : 'border-transparent text-neutral glass'
                }`}
              >
                {opt.label}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

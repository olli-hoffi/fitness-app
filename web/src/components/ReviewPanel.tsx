import { useState } from 'react'
import { api, ApiError } from '../lib/api'
import type { WeeklyPlan, WeeklyReview } from '../lib/types'
import { LineChart } from './TrendChart'

// Mirrors api/store.py week_id()/week_start(): ISO week, Monday-anchored,
// zero-padded. Used only to compute "the week after wid" for the "generate
// next week" button; the backend remains the source of truth for the plan.
function nextWeekId(wid: string): string {
  const [yearStr, weekStr] = wid.split('-W')
  const year = Number(yearStr)
  const week = Number(weekStr)
  // ISO week 1 always contains Jan 4th.
  const jan4 = new Date(Date.UTC(year, 0, 4))
  const jan4Day = (jan4.getUTCDay() + 6) % 7 // Monday = 0
  const week1Monday = new Date(jan4)
  week1Monday.setUTCDate(jan4.getUTCDate() - jan4Day)
  const monday = new Date(week1Monday)
  monday.setUTCDate(week1Monday.getUTCDate() + (week - 1) * 7 + 7)

  // Recompute the ISO week/year for `monday`.
  const target = new Date(monday)
  target.setUTCDate(target.getUTCDate() + 3 - ((target.getUTCDay() + 6) % 7))
  const isoYear = target.getUTCFullYear()
  const jan4Target = new Date(Date.UTC(isoYear, 0, 4))
  const isoWeek =
    1 +
    Math.round(
      ((target.getTime() - jan4Target.getTime()) / 86400000 -
        3 +
        ((jan4Target.getUTCDay() + 6) % 7)) /
        7,
    )
  return `${isoYear}-W${String(isoWeek).padStart(2, '0')}`
}

interface ReviewPanelProps {
  wid: string
  review: WeeklyReview
  onDecided: () => void
}

export function ReviewPanel({ wid, review, onDecided }: ReviewPanelProps) {
  const [editing, setEditing] = useState(false)
  const [editedType, setEditedType] = useState(review.suggestedAdjustment.effect.type)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [nextPlan, setNextPlan] = useState<WeeklyPlan | null>(null)

  const { plannedVsActual: pva, readinessSummary, paceNotes } = review
  const decided = Boolean(review.decision?.decision)

  async function decide(decision: 'accepted' | 'edited' | 'rejected', finalAdjustment: unknown) {
    setBusy(true)
    setError(null)
    try {
      await api.post(`/api/reviews/${wid}/decision`, { decision, finalAdjustment })
      onDecided()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save the decision.')
    } finally {
      setBusy(false)
    }
  }

  async function generateNextWeek() {
    setBusy(true)
    setError(null)
    try {
      const plan = await api.post<WeeklyPlan>(
        `/api/plans/generate?week=${nextWeekId(wid)}`,
      )
      setNextPlan(plan)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not generate next week.')
    } finally {
      setBusy(false)
    }
  }

  const readinessValues = [
    readinessSummary.greenDays,
    readinessSummary.yellowDays,
    readinessSummary.redDays,
  ]

  return (
    <div className="space-y-3">
      <div className="rounded-2xl p-4 glass">
        <div className="text-sm font-medium text-text">Planned vs actual</div>
        <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
          <div className="text-neutral">
            Planned <span className="text-text">{pva.plannedSessions}</span>
          </div>
          <div className="text-neutral">
            Logged <span className="text-text">{pva.loggedSessions}</span>
          </div>
          <div className="text-neutral">
            Full <span className="text-text">{pva.fullCompletions}</span>
          </div>
          <div className="text-neutral">
            Partial <span className="text-text">{pva.partialCompletions}</span>
          </div>
          <div className="text-neutral">
            Aborted <span className="text-text">{pva.abortedCompletions}</span>
          </div>
          {pva.meanRpe !== null ? (
            <div className="text-neutral">
              Mean RPE <span className="text-text">{pva.meanRpe.toFixed(1)}</span>
            </div>
          ) : null}
        </div>
        {pva.unloggedSessions.length > 0 ? (
          <div className="mt-3">
            <div className="text-xs text-neutral">Not logged (no judgment, just the facts)</div>
            <ul className="mt-1 space-y-0.5">
              {pva.unloggedSessions.map((s) => (
                <li key={s.sessionId} className="text-sm text-text">
                  {s.title}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>

      <div className="rounded-2xl p-4 glass">
        <div className="text-sm font-medium text-text">Readiness this week</div>
        <div className="mt-2 flex justify-between text-sm">
          <span className="text-green">{readinessSummary.greenDays} green</span>
          <span className="text-yellow">{readinessSummary.yellowDays} yellow</span>
          <span className="text-red">{readinessSummary.redDays} red</span>
        </div>
        <div className="mt-2">
          <LineChart values={readinessValues} labels={['green', 'yellow', 'red']} />
        </div>
      </div>

      <div className="rounded-2xl p-4 glass">
        <div className="text-sm font-medium text-text">Nutrition and bodyweight</div>
        <p className="mt-1 text-sm text-neutral">
          Nutrition adherence:{' '}
          <span className="text-text">
            {review.nutritionAdherence !== null
              ? `${Math.round(review.nutritionAdherence * 100)}%`
              : 'not enough logged days'}
          </span>
        </p>
        <p className="mt-1 text-sm text-neutral">
          Bodyweight trend:{' '}
          <span className="text-text">
            {review.bodyweightTrend !== null ? `${review.bodyweightTrend} kg (7-day avg)` : 'no data'}
          </span>
        </p>
      </div>

      {paceNotes.length > 0 ? (
        <div className="rounded-2xl p-4 glass">
          <div className="text-sm font-medium text-text">Pace notes</div>
          <ul className="mt-2 space-y-1">
            {paceNotes.map((n) => (
              <li key={n.sessionId} className="flex justify-between text-sm">
                <span className="text-neutral">{n.zone}</span>
                <span className="text-text">{n.status}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="rounded-2xl ring-1 ring-accent/25 glass p-4">
        <div className="text-sm font-medium text-text">Suggested adjustment</div>
        <p className="mt-1 text-sm text-neutral">{review.suggestedAdjustment.text}</p>

        {decided ? (
          <p className="mt-3 text-sm text-text">
            Decision recorded: {review.decision?.decision}
          </p>
        ) : editing ? (
          <div className="mt-3 space-y-2">
            <label className="block">
              <span className="mb-1 block text-xs text-neutral">Adjustment type</span>
              <input
                type="text"
                value={editedType}
                onChange={(e) => setEditedType(e.target.value)}
                className="h-12 w-full rounded-2xl border border-accent-2/20 bg-surface/70 px-4 text-text outline-none focus:border-accent/50"
              />
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  decide('edited', { ...review.suggestedAdjustment.effect, type: editedType })
                }
                className="h-12 flex-1 rounded-2xl bg-gradient-to-br from-accent to-accent-2 text-sm font-semibold text-bg accent-glow disabled:opacity-40"
              >
                Save edit
              </button>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="h-12 flex-1 rounded-2xl text-sm text-text glass"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => decide('accepted', review.suggestedAdjustment.effect)}
              className="h-12 flex-1 rounded-2xl bg-gradient-to-br from-accent to-accent-2 text-sm font-semibold text-bg accent-glow disabled:opacity-40"
            >
              Accept
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setEditing(true)}
              className="h-12 flex-1 rounded-2xl text-sm text-text glass"
            >
              Edit
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => decide('rejected', null)}
              className="h-12 flex-1 rounded-2xl text-sm text-text glass"
            >
              Reject
            </button>
          </div>
        )}
      </div>

      {decided ? (
        <button
          type="button"
          disabled={busy}
          onClick={generateNextWeek}
          className="flex h-12 w-full items-center justify-center rounded-2xl bg-gradient-to-br from-accent to-accent-2 text-sm font-semibold text-bg accent-glow disabled:opacity-40"
        >
          Generate next week
        </button>
      ) : null}

      {nextPlan ? (
        <div className="rounded-2xl border border-accent/40 bg-accent/10 p-4">
          <div className="text-sm font-medium text-text">Next week: {nextPlan.weekId}</div>
          {nextPlan.appliedAdjustment ? (
            <p className="mt-1 text-sm text-neutral">
              Applied: {String(nextPlan.appliedAdjustment.type)}
            </p>
          ) : (
            <p className="mt-1 text-sm text-neutral">No adjustment applied; the plan repeats.</p>
          )}
        </div>
      ) : null}

      {error ? (
        <p className="rounded-xl border border-red/40 bg-red/10 p-2 text-sm text-red">{error}</p>
      ) : null}
    </div>
  )
}

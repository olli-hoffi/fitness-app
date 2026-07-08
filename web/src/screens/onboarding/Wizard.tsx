// Onboarding wizard: owns the draft state, hydrates it from
// GET /api/onboarding-draft on mount, PUTs on step change and field blur.
// Progress is resumable: the furthest completed step is stored on the
// draft itself (`_furthestStep`) so closing and reopening the browser
// resumes there.
import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../../lib/api'
import type { OnboardingDraft } from '../../lib/types'
import { STEPS } from './steps'

function visibleSteps(draft: OnboardingDraft) {
  return STEPS.filter((step) => step.isVisible(draft))
}

export function Wizard() {
  const navigate = useNavigate()
  const [draft, setDraft] = useState<OnboardingDraft | null>(null)
  const [stepIndex, setStepIndex] = useState(0)
  const [loading, setLoading] = useState(true)
  const draftRef = useRef<OnboardingDraft>({})

  useEffect(() => {
    let cancelled = false
    api
      .get<OnboardingDraft>('/api/onboarding-draft')
      .then((loaded) => {
        if (cancelled) return
        const initial = loaded && Object.keys(loaded).length > 0 ? loaded : {}
        draftRef.current = initial
        setDraft(initial)
        const furthest = typeof initial._furthestStep === 'number' ? initial._furthestStep : 0
        const steps = visibleSteps(initial)
        const clamped = Math.min(furthest, steps.length - 1)
        setStepIndex(Math.max(0, clamped))
      })
      .catch(() => {
        if (cancelled) return
        setDraft({})
        setStepIndex(0)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const persist = useCallback((next: OnboardingDraft) => {
    draftRef.current = next
    void api.put('/api/onboarding-draft', next)
  }, [])

  const setField = useCallback(
    (key: string, value: unknown) => {
      setDraft((prev) => {
        const next = { ...(prev ?? {}), [key]: value }
        draftRef.current = next
        return next
      })
    },
    [],
  )

  const commit = useCallback(() => {
    persist(draftRef.current)
  }, [persist])

  if (loading || draft === null) {
    return <div className="p-4 text-neutral">Loading...</div>
  }

  const steps = visibleSteps(draft)
  const current = steps[stepIndex]
  const isLast = stepIndex === steps.length - 1
  const isFirst = stepIndex === 0
  const StepComponent = current.component

  const goNext = () => {
    const furthest = Math.max(
      typeof draft._furthestStep === 'number' ? draft._furthestStep : 0,
      stepIndex + 1,
    )
    const next = { ...draft, _furthestStep: furthest }
    setDraft(next)
    persist(next)

    if (isLast) {
      void api.post('/api/onboarding/complete').then(() => {
        navigate('/summary', { replace: true })
      })
      return
    }
    setStepIndex((i) => Math.min(i + 1, steps.length - 1))
  }

  const goBack = () => {
    if (isFirst) return
    setStepIndex((i) => Math.max(i - 1, 0))
  }

  const progressPct = Math.round(((stepIndex + 1) / steps.length) * 100)

  return (
    <div className="flex min-h-screen flex-col p-4 pb-8">
      <div className="mb-5 rounded-2xl p-4 glass">
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-accent to-accent-2 accent-glow transition-all"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <div className="mt-2 flex items-center justify-between text-xs text-neutral">
          <span>
            Step {stepIndex + 1} of {steps.length}
          </span>
          <span className="font-medium text-text">{current.title}</span>
        </div>
      </div>

      <div className="flex-1 rounded-3xl p-5 glass">
        <StepComponent draft={draft} setField={setField} commit={commit} />
      </div>

      <div className="mt-6 flex gap-3">
        {!isFirst ? (
          <button
            type="button"
            onClick={goBack}
            className="h-12 flex-1 rounded-2xl text-sm font-medium text-text glass"
          >
            Back
          </button>
        ) : null}
        <button
          type="button"
          onClick={goNext}
          className="flex h-12 flex-1 items-center justify-center rounded-2xl bg-gradient-to-br from-accent to-accent-2 text-sm font-semibold text-bg accent-glow"
        >
          {isLast ? 'Finish' : 'Continue'}
        </button>
      </div>
    </div>
  )
}

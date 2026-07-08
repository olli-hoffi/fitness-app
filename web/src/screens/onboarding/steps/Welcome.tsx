import type { StepProps } from '../steps'

export function Welcome(_props: StepProps) {
  return (
    <div className="flex flex-col gap-4">
      <span className="text-xs font-medium uppercase tracking-wide text-muted">Setup</span>
      <h1 className="text-2xl font-bold tracking-tight text-text">
        Let's set up your training
      </h1>
      <p className="text-sm text-neutral">
        This takes about five minutes. We will ask about your goal, your current training,
        recovery, schedule, and equipment, then build a baseline your plan runs from. You can
        edit any of it later.
      </p>
      <p className="text-sm text-neutral">
        Nothing here is a race. Answer as honestly as you can, the plan only works if the
        starting point is real.
      </p>
    </div>
  )
}

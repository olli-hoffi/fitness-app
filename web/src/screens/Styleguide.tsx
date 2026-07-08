import { useState } from 'react'
import type { ReactNode } from 'react'
import { Button, Pill, Stat, Skeleton, SegmentedControl } from '../components/kit'
import { Card } from '../components/Card'

const TYPE_SAMPLES: Array<{ cls: string; name: string }> = [
  { cls: 'text-display', name: 'Display 2rem' },
  { cls: 'text-title', name: 'Title 1.375rem' },
  { cls: 'text-body', name: 'Body 0.9375rem' },
  { cls: 'text-label uppercase', name: 'Label 0.75rem' },
]

const SWATCHES: Array<{ token: string; cls: string }> = [
  { token: 'bg', cls: 'bg-bg' },
  { token: 'surface', cls: 'bg-surface' },
  { token: 'surface-2', cls: 'bg-surface-2' },
  { token: 'accent', cls: 'bg-accent' },
  { token: 'accent-2', cls: 'bg-accent-2' },
  { token: 'green', cls: 'bg-green' },
  { token: 'yellow', cls: 'bg-yellow' },
  { token: 'red', cls: 'bg-red' },
]

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-8">
      <h2 className="mb-3 text-title text-text">{title}</h2>
      {children}
    </section>
  )
}

// Dev-only reference: every token and kit component in one place so the design
// system is inspectable in isolation before it lands on real screens.
export function Styleguide() {
  const [seg, setSeg] = useState<'a' | 'b' | 'c'>('a')

  return (
    <div className="px-4 py-6">
      <h1 className="mb-6 text-display text-text">Design kit</h1>

      <Section title="Type scale">
        <Card className="space-y-2">
          {TYPE_SAMPLES.map((t) => (
            <p key={t.cls} className={`${t.cls} text-text`}>
              {t.name}
            </p>
          ))}
          <p className="num text-data text-accent">1234.5 tabular</p>
        </Card>
      </Section>

      <Section title="Colour">
        <div className="grid grid-cols-4 gap-2">
          {SWATCHES.map((s) => (
            <div key={s.token} className="text-center">
              <div className={`${s.cls} h-12 rounded-xl ring-1 ring-white/10`} />
              <div className="mt-1 text-label text-neutral">{s.token}</div>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Glass tiers">
        <div className="grid grid-cols-3 gap-2">
          <div className="glass-0 flex h-20 items-center justify-center rounded-2xl text-label text-neutral">glass-0</div>
          <div className="glass-1 flex h-20 items-center justify-center rounded-2xl text-label text-neutral">glass-1</div>
          <div className="glass-2 flex h-20 items-center justify-center rounded-2xl text-label text-neutral">glass-2</div>
        </div>
      </Section>

      <Section title="Buttons">
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Button variant="primary">Primary</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="primary" disabled>
              Disabled
            </Button>
          </div>
          <Button variant="primary" size="lg" fullWidth>
            Large full width
          </Button>
        </div>
      </Section>

      <Section title="Pills">
        <div className="flex flex-wrap gap-2">
          <Pill tone="neutral">Neutral</Pill>
          <Pill tone="accent">Accent</Pill>
          <Pill tone="green">Green</Pill>
          <Pill tone="yellow">Yellow</Pill>
          <Pill tone="red">Red</Pill>
        </div>
      </Section>

      <Section title="Stats">
        <div className="grid grid-cols-2 gap-3">
          <Card>
            <Stat label="Streak" value="12" hint="days" accent />
          </Card>
          <Card>
            <Stat label="Best 5k" value="21:40" hint="2 weeks ago" />
          </Card>
        </div>
      </Section>

      <Section title="Segmented control">
        <SegmentedControl
          segments={[
            { value: 'a', label: 'Review' },
            { value: 'b', label: 'Score' },
            { value: 'c', label: 'Trends' },
          ]}
          value={seg}
          onChange={setSeg}
        />
        <p className="mt-2 text-body text-neutral">Selected: {seg}</p>
      </Section>

      <Section title="Skeletons">
        <div className="space-y-2">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-4 w-1/2" />
          <div className="flex items-center gap-3">
            <Skeleton circle className="h-12 w-12" />
            <Skeleton className="h-12 flex-1" />
          </div>
        </div>
      </Section>
    </div>
  )
}

export default Styleguide

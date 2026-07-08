// One profile per skill selected in GoalDetails (skillTargets). For each
// skill we ask which prerequisite nodes are already owned (used by the
// interpreter to resolve the current node), notes, a limiter, joint flags,
// weekly frequency and priority. Writes skillProfilesInput exactly as the
// interpreter expects it (see api/interpreter.py _skill_profiles).
import { useEffect, useState } from 'react'
import { api } from '../../../lib/api'
import { ChoiceGrid, NumberField, TextArea } from '../../../components/inputs'
import type { StepProps } from '../steps'

interface SkillNodeContent {
  id: string
  name: string
  prerequisites?: string[]
}

interface SkillTreeContent {
  skillId: string
  name: string
  nodes: SkillNodeContent[]
}

interface SkillProfileInput {
  skillId: string
  prerequisitesOwned: string[]
  bestNotes: string
  limiter: string | null
  jointFlags: string[]
  weeklyFrequency: number
  priority: 'primary' | 'secondary' | 'block'
}

const PRIORITY_OPTIONS = [
  { value: 'primary', label: 'Primary focus' },
  { value: 'secondary', label: 'Secondary focus' },
  { value: 'block', label: 'Occasional block' },
]

export function SkillBranch({ draft, setField, commit }: StepProps) {
  const [trees, setTrees] = useState<Record<string, SkillTreeContent>>({})
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    let cancelled = false
    api
      .get<Record<string, SkillTreeContent>>('/api/content/skills')
      .then((data) => {
        if (!cancelled) setTrees(data)
      })
      .catch(() => {
        if (!cancelled) setTrees({})
      })
      .finally(() => {
        if (!cancelled) setLoaded(true)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const skillTargets = (draft.skillTargets as string[]) ?? []
  const profiles = (draft.skillProfilesInput as SkillProfileInput[]) ?? []

  const profileFor = (skillId: string): SkillProfileInput =>
    profiles.find((p) => p.skillId === skillId) ?? {
      skillId,
      prerequisitesOwned: [],
      bestNotes: '',
      limiter: null,
      jointFlags: [],
      weeklyFrequency: 2,
      priority: 'primary',
    }

  const updateProfile = (skillId: string, patch: Partial<SkillProfileInput>) => {
    const existing = profileFor(skillId)
    const next = { ...existing, ...patch }
    const rest = profiles.filter((p) => p.skillId !== skillId)
    setField('skillProfilesInput', [...rest, next])
  }

  if (!loaded) {
    return <div className="text-sm text-neutral">Loading skill trees...</div>
  }

  if (skillTargets.length === 0) {
    return (
      <p className="text-sm text-neutral">
        No skills selected yet. Go back to the goal step and pick at least one skill to configure
        it here.
      </p>
    )
  }

  return (
    <div className="flex flex-col gap-8">
      {skillTargets.map((skillId) => {
        const tree = trees[skillId]
        const profile = profileFor(skillId)
        const nodeOptions =
          tree?.nodes.map((n) => ({ value: n.id, label: n.name })) ?? []

        return (
          <div key={skillId} className="flex flex-col gap-3 border-b border-accent-2/15 pb-6 last:border-b-0 last:pb-0">
            <span className="text-sm font-medium">{tree?.name ?? skillId}</span>

            {nodeOptions.length > 0 ? (
              <div>
                <span className="mb-2 block text-xs text-neutral">
                  Which progressions do you already own?
                </span>
                <div className="flex flex-col gap-2">
                  {nodeOptions.map((opt) => {
                    const active = profile.prerequisitesOwned.includes(opt.value)
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => {
                          const owned = active
                            ? profile.prerequisitesOwned.filter((id) => id !== opt.value)
                            : [...profile.prerequisitesOwned, opt.value]
                          updateProfile(skillId, { prerequisitesOwned: owned })
                          commit()
                        }}
                        className={`flex min-h-12 items-center justify-between rounded-2xl border px-4 py-2 text-left text-sm transition-colors ${
                          active
                            ? 'border-accent/60 bg-gradient-to-br from-accent/25 to-accent-2/15 text-text'
                            : 'glass text-text'
                        }`}
                      >
                        {opt.label}
                      </button>
                    )
                  })}
                </div>
              </div>
            ) : null}

            <TextArea
              label="Best result / notes so far"
              value={profile.bestNotes}
              onChange={(v) => updateProfile(skillId, { bestNotes: v })}
              onBlurCommit={commit}
              rows={2}
            />

            <TextArea
              label="Anything limiting progress? (optional)"
              value={profile.limiter ?? ''}
              onChange={(v) => updateProfile(skillId, { limiter: v || null })}
              onBlurCommit={commit}
              rows={2}
            />

            <NumberField
              label="Sessions per week for this skill"
              value={profile.weeklyFrequency}
              onChange={(v) => updateProfile(skillId, { weeklyFrequency: v ?? 1 })}
              onBlurCommit={commit}
              step={1}
              min={1}
            />

            <div>
              <span className="mb-2 block text-xs text-neutral">Priority</span>
              <ChoiceGrid
                options={PRIORITY_OPTIONS}
                value={profile.priority}
                onChange={(v) => {
                  updateProfile(skillId, { priority: v as SkillProfileInput['priority'] })
                  commit()
                }}
              />
            </div>
          </div>
        )
      })}
    </div>
  )
}

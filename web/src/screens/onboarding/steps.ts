// Step registry for the onboarding wizard. Order here is the spec order
// (Welcome is step 1). isVisible lets the wizard skip steps whose fields
// do not apply (currently only SkillBranch).
import type { ComponentType } from 'react'
import type { OnboardingDraft } from '../../lib/types'
import { Welcome } from './steps/Welcome'
import { Safety } from './steps/Safety'
import { Mode } from './steps/Mode'
import { GoalDetails } from './steps/GoalDetails'
import { TrainingBaseline } from './steps/TrainingBaseline'
import { Benchmarks } from './steps/Benchmarks'
import { SkillBranch } from './steps/SkillBranch'
import { Recovery } from './steps/Recovery'
import { Schedule } from './steps/Schedule'
import { Environment } from './steps/Environment'
import { Nutrition } from './steps/Nutrition'
import { Preferences } from './steps/Preferences'

export interface StepProps {
  draft: OnboardingDraft
  setField: (key: string, value: unknown) => void
  commit: () => void
}

export interface StepDef {
  key: string
  title: string
  component: ComponentType<StepProps>
  isVisible: (draft: OnboardingDraft) => boolean
}

const alwaysVisible = () => true

export const STEPS: StepDef[] = [
  { key: 'welcome', title: 'Welcome', component: Welcome, isVisible: alwaysVisible },
  { key: 'safety', title: 'Safety check', component: Safety, isVisible: alwaysVisible },
  { key: 'mode', title: 'Training focus', component: Mode, isVisible: alwaysVisible },
  { key: 'goalDetails', title: 'Your goal', component: GoalDetails, isVisible: alwaysVisible },
  {
    key: 'trainingBaseline',
    title: 'Current training',
    component: TrainingBaseline,
    isVisible: alwaysVisible,
  },
  { key: 'benchmarks', title: 'Benchmarks', component: Benchmarks, isVisible: alwaysVisible },
  {
    key: 'skillBranch',
    title: 'Skill work',
    component: SkillBranch,
    isVisible: (draft) =>
      draft.primaryMode === 'calisthenics-skill' || draft.includeSkillBlocks === true,
  },
  { key: 'recovery', title: 'Recovery', component: Recovery, isVisible: alwaysVisible },
  { key: 'schedule', title: 'Weekly schedule', component: Schedule, isVisible: alwaysVisible },
  { key: 'environment', title: 'Equipment', component: Environment, isVisible: alwaysVisible },
  { key: 'nutrition', title: 'Nutrition', component: Nutrition, isVisible: alwaysVisible },
  { key: 'preferences', title: 'Preferences', component: Preferences, isVisible: alwaysVisible },
]

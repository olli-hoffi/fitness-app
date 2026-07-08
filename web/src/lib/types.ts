// TypeScript interfaces mirroring the Fitness OS API JSON contracts.
// Field names match the API output exactly (camelCase). Fields whose exact
// shape was not fully pinned down by the API code are marked optional
// rather than guessed as required, and Record<string, unknown> is used
// where the API stores an open-ended dict.

export interface Domain {
  level: number
  evidence: string
  limiter: string | null
}

export interface Capacity {
  maxHardSessionsPerWeek: number
  trainingDays: string[]
  longSessionDay: string
  restDay: string
}

export interface RecoveryProfile {
  recoveryStatus: 'green' | 'yellow' | 'red'
  [key: string]: unknown
}

// from api/interpreter.py (_skill_profiles)
export interface SkillProfile {
  skillId: string
  currentNodeId: string
  bestNotes: string
  limiter: string | null
  priority: string
  weeklyFrequency: number
  jointFlags: string[]
}

export interface NutritionTargets {
  kcal: number
  proteinG: number
  carbsG: number
  fatG: number
  waterMl: number
}

export interface HrZone {
  zone: number
  lo: number
  hi: number
}

export interface RunEvent {
  dateISO: string
  distanceKm: number
  targetSeconds: number
}

export interface Baseline {
  primaryMode: string
  domains: Record<string, Domain>
  capacity: Capacity
  recoveryProfile: RecoveryProfile
  skillProfiles: SkillProfile[]
  safetyFlags: string[]
  nutritionTargets: NutritionTargets
  nutritionProfile: Record<string, unknown>
  paceZones: (Record<string, number> & { easyRange?: { fast: number; slow: number } }) | null
  vdot?: number | null
  hrZones: HrZone[]
  priorityMix: number | null
  planningConfidence: 'high' | 'medium' | 'low'
  preferences: Record<string, unknown>
  event?: RunEvent | null
  createdAt?: string
  forceBlockType?: string
}

export interface BlockPosition {
  week: number
  of: number
  sequence: string[]
}

export interface MainWorkItem {
  exerciseId: string
  sets?: number
  reps?: number
  timeSeconds?: number
  loadHint?: string
  restSeconds?: number
  paceZone?: string
  paceSecondsPerKm?: number
  hrZone?: HrZone
  substitutedFor?: string
  note?: string
  skillId?: string
  skillNodeId?: string
  dosage?: string
}

// A resolved drill dosage, from api/planner/skills.py (_resolve_drill).
// regression/progression may be null when no safe drill was found.
export interface SkillDrill {
  exerciseId: string
  dosage: string
  substitutedFor?: string
  note?: string
}

// from api/planner/skills.py (insert(), the skillBlock dict)
export interface SkillBlock {
  skillId: string
  skillName: string
  nodeId: string
  nodeName: string
  drill: SkillDrill
  regression: SkillDrill | null
  progression: SkillDrill | null
  stopConditions: string[]
}

// from api/planner/sessions.py (assemble() and rest_session()): every
// session, including rest days, carries this full field set.
export interface Session {
  id: string
  date: string
  day: string
  type: string
  title: string
  purpose?: string
  intensity: string
  durationClass: string | null
  durationMin: number
  anchor: boolean
  required: boolean
  level: string | null
  why?: string
  status: string
  mainWork: MainWorkItem[]
  warmup?: string[]
  cooldown?: string[]
  skillBlock?: SkillBlock | null
  fallbackYellow?: Fallback | null
  fallbackRed?: Fallback | null
  substitutionCount?: number
}

export interface AppliedAdjustment {
  type: string
  [key: string]: unknown
}

// from api/planner/__init__.py (generate_plan())
export interface WeeklyPlan {
  weekId: string
  weekStart: string
  blockType: string
  blockPosition: BlockPosition
  mainAdaptationTarget: string
  sessions: Session[]
  planWarnings: string[]
  explanations: string[]
  appliedAdjustment: AppliedAdjustment | null
}

// Request payload for POST /api/readiness. Field names are assumptions
// based on the factors ReadinessResult reports (sleep, soreness, stress,
// motivation, pain); kept optional/loose since the exact request schema
// is not exposed to the client library beyond "send readiness inputs".
export interface ReadinessCheck {
  date?: string
  sleepHours?: number
  soreness?: number
  stress?: number
  motivation?: number
  pain?: boolean
  [key: string]: unknown
}

export interface ReadinessFactor {
  name: string
  points: number
  note: string
}

export interface ReadinessResult {
  status: 'green' | 'yellow' | 'red'
  score: number
  factors: ReadinessFactor[]
  professionalSupportNote: boolean
  decision?: string
}

export interface StrengthSet {
  exerciseId: string
  weight?: number
  reps?: number
}

export interface RunSummary {
  distanceKm: number
  avgPaceSecPerKm: number
}

export interface SkillWorkItem {
  exerciseId: string
  holdSeconds?: number | null
  reps?: number | null
}

export interface WorkoutLog {
  sessionId: string
  weekId?: string
  sessionType?: string
  date?: string
  minutes?: number
  completion?: 'full' | 'partial' | 'aborted'
  rpe?: number | null
  strengthSets?: StrengthSet[]
  runSummary?: RunSummary | null
  skillWork?: SkillWorkItem[]
  pain?: unknown
  energy?: unknown
  note?: string
  inProgress?: boolean
}

// Nutrition day log. Confirmed against api/main.py post_nutrition() and
// api/tests/test_api.py make_nutrition_day(): meals + weightKg are posted by
// the client; totals and targetsSnapshot are computed server-side and only
// present after a POST/GET round trip. waterMl/alcoholUnits/dayQuality are
// free-form fields the day dict accepts but the backend does not itself
// compute (day is an open dict), so they are optional client-owned fields.
export interface NutritionMeal {
  name: string
  kcal?: number
  proteinG?: number
  carbsG?: number
  fatG?: number
  [key: string]: unknown
}

export interface NutritionTotals {
  kcal: number
  proteinG: number
  carbsG: number
  fatG: number
}

export interface NutritionDay {
  date: string
  weightKg?: number | null
  waterMl?: number
  alcoholUnits?: number
  dayQuality?: 'good' | 'ok' | 'rough' | null
  meals?: NutritionMeal[]
  totals?: NutritionTotals
  targetsSnapshot?: NutritionTargets
  [key: string]: unknown
}

export interface MealPreset {
  id: string
  name: string
  kcal?: number
  proteinG?: number
  carbsG?: number
  fatG?: number
  lastUsed?: string | null
  [key: string]: unknown
}

export interface UnloggedSession {
  sessionId: string
  title: string
  type: string
}

export interface PlannedVsActual {
  plannedSessions: number
  loggedSessions: number
  fullCompletions: number
  partialCompletions: number
  abortedCompletions: number
  unloggedSessions: UnloggedSession[]
  meanRpe: number | null
}

export interface ReadinessSummary {
  greenDays: number
  yellowDays: number
  redDays: number
}

export interface PaceNote {
  sessionId: string
  zone: string
  plannedSecPerKm: number
  actualSecPerKm: number
  status: string
}

export interface SuggestedAdjustment {
  text: string
  effect: {
    type: string
    [key: string]: unknown
  }
}

// from api/main.py (post_review_decision): written onto the stored review
// after Olli accepts/rejects the suggestedAdjustment; absent until then.
export interface ReviewDecision {
  decision: string | null
  finalAdjustment: unknown
}

// from api/review.py (build())
export interface WeeklyReview {
  weekId: string
  plannedVsActual: PlannedVsActual
  readinessSummary: ReadinessSummary
  nutritionAdherence: number | null
  bodyweightTrend: number | null
  paceNotes: PaceNote[]
  suggestedAdjustment: SuggestedAdjustment
  decision?: ReviewDecision
}

// Skill tree content (from /api/content/skills, confirmed against
// content/skills/*.json and api/content.py load_skills(), which keys the
// returned dict by tree["skillId"]).
export interface SkillCriterion {
  metric: string
  value: number
  exerciseId: string
}

export interface SkillDrillSet {
  regression: SkillDrill | null
  current: SkillDrill | null
  progression: SkillDrill | null
}

export interface SkillNode {
  id: string
  name: string
  prerequisites: string[]
  entryCriterion: SkillCriterion
  exitCriterion: SkillCriterion
  drills: SkillDrillSet
  stopConditions: string[]
  [key: string]: unknown
}

export interface SkillTree {
  skillId: string
  name: string
  jointLoad?: string[]
  nodes: SkillNode[]
  [key: string]: unknown
}

// GET /api/content/skills returns a dict keyed by skillId (content.load_skills()).
export type SkillTreeMap = Record<string, SkillTree>

export interface Exercise {
  id: string
  name: string
  domain?: string
  pattern?: string
  targetMuscles?: string[]
  equipment?: string[]
  setup?: string
  execution?: string
  commonMistakes?: string[]
  substitutions?: string[]
  contraindications?: string[]
  progressionRule?: string
  [key: string]: unknown
}

// GET /api/content/exercises returns a dict keyed by exercise id.
export type ExerciseMap = Record<string, Exercise>

// fallbackYellow / fallbackRed on a session: a lighter alternative session.
export interface Fallback {
  title: string
  changes?: string
  mainWork: MainWorkItem[]
}

// POST /api/readiness echoes the stored record plus the swap outcome.
export interface ReadinessResponse extends ReadinessResult {
  date: string
  decision: string
  swappedSession: Session | null
}

// GET /api/analytics/score returns a dict keyed by domain name (confirmed by
// curl against api/analytics.py domain_scores()); each entry has no "domain"
// field of its own, the key IS the domain.
export interface DomainScore {
  score: number
  base: number
  evidence: string[]
}

export type ScoreMap = Record<string, DomainScore>

// GET /api/analytics/trends?weeks=N (api/main.py get_trends() over
// analytics.py load_mix()): one entry per week with minutes spent in each
// load group, plus the week's average readiness score and bodyweight when
// those were logged (null otherwise).
export interface TrendWeek {
  weekId: string
  cardio: number
  strength: number
  skill: number
  other: number
  readinessAvg: number | null
  bodyweightKg: number | null
}

export type Trends = TrendWeek[]

// GET /api/analytics/muscle-volume?week=<wid> (api/main.py get_muscle_volume()
// over analytics.muscle_volume()): muscleGroup -> hard set count for that week.
// Empty dict when nothing was logged.
export type MuscleVolume = Record<string, number>

// GET /api/analytics/prs (api/main.py get_prs() + analytics.detect_prs()).
export interface Pr {
  kind: 'lift' | 'pace' | 'skill'
  label: string
  value: number
  previous: number | null
  date?: string
  sessionId?: string
}

export type Prs = Pr[]

// GET /api/analytics/stats is not a route (all-time totals are computed by
// analytics.all_time_stats but no route exposes it directly); PRs & Stats
// screen derives totals client-side from /api/workouts + /api/history.
export interface AllTimeStats {
  workouts: number
  hours: number
  runKm: number
}

export interface Streak {
  current: number
  best: number
}

export interface WeekStatus {
  done: number
  planned: number
}

export interface TodayResponse {
  date: string
  session: Session | null
  readiness: ReadinessResult | null
  inProgressWorkout: WorkoutLog | null
  weekStatus: WeekStatus
  streak: Streak
}

// Flat onboarding answers dict; all fields optional since the wizard fills
// it incrementally via PUT /api/onboarding-draft.
export interface OnboardingDraft {
  [key: string]: unknown
}

import type { SkillCriterion, SkillDrill, SkillNode, SkillTree } from '../lib/types'

// 'tracked' renders done/current/locked against currentNodeId (the plan view).
// 'preview' renders the whole progression read-only for library browsing:
// every node fully expanded, the first node marked as the start, nothing
// dimmed as locked, no logging or advancing actions.
export type SkillTreeViewMode = 'tracked' | 'preview'

type NodeStatus = 'done' | 'current' | 'locked' | 'start' | 'step'

function trackedStatus(node: SkillNode, nodes: SkillNode[], currentNodeId: string | undefined): NodeStatus {
  if (!currentNodeId) return 'locked'
  const currentIndex = nodes.findIndex((n) => n.id === currentNodeId)
  const nodeIndex = nodes.findIndex((n) => n.id === node.id)
  if (nodeIndex < currentIndex) return 'done'
  if (nodeIndex === currentIndex) return 'current'
  return 'locked'
}

const STATUS_STYLES: Record<NodeStatus, string> = {
  done: 'border-accent/40 bg-accent/10',
  current: 'border-accent/60 glass-raised',
  locked: 'border-transparent glass opacity-55',
  start: 'border-accent/40 glass-raised',
  step: 'border-transparent glass',
}

const STATUS_TEXT: Record<NodeStatus, string> = {
  done: 'text-accent',
  current: 'text-text',
  locked: 'text-muted',
  start: 'text-accent',
  step: 'text-muted',
}

function statusLabel(status: NodeStatus, index: number): string {
  if (status === 'done') return 'Done'
  if (status === 'current') return 'Current'
  if (status === 'locked') return 'Locked'
  if (status === 'start') return 'Start here'
  return `Step ${index + 1}`
}

function DrillLine({ label, drill }: { label: string; drill: SkillDrill | null }) {
  if (!drill) return null
  return (
    <div className="text-xs text-neutral">
      <span className="font-medium text-text">{label}: </span>
      {drill.exerciseId} · {drill.dosage}
    </div>
  )
}

function CriterionLine({ label, criterion }: { label: string; criterion: SkillCriterion | null | undefined }) {
  if (!criterion) return null
  return (
    <div className="text-xs text-neutral">
      <span className="font-medium text-text">{label}: </span>
      {criterion.value} {criterion.metric} on {criterion.exerciseId}
    </div>
  )
}

interface SkillTreeViewProps {
  tree: SkillTree
  currentNodeId?: string
  bestResult?: (exerciseId: string) => number | null
  onLogExposure?: (node: SkillNode) => void
  readyToAdvance?: boolean
  onAdvance?: () => void
  mode?: SkillTreeViewMode
}

export function SkillTreeView({
  tree,
  currentNodeId,
  bestResult,
  onLogExposure,
  readyToAdvance = false,
  onAdvance,
  mode = 'tracked',
}: SkillTreeViewProps) {
  const nodes = tree.nodes ?? []
  const preview = mode === 'preview'

  return (
    <div className="space-y-2">
      {nodes.map((node, index) => {
        const status: NodeStatus = preview
          ? index === 0
            ? 'start'
            : 'step'
          : trackedStatus(node, nodes, currentNodeId)
        const exitMetric = node.exitCriterion
        const best = exitMetric ? (bestResult?.(exitMetric.exerciseId) ?? null) : null
        const showDetails = preview || status === 'current'

        return (
          <div key={node.id} className={`rounded-2xl border p-4 ${STATUS_STYLES[status]}`}>
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-text">{node.name}</span>
              <span className={`text-xs font-medium ${STATUS_TEXT[status]}`}>
                {statusLabel(status, index)}
              </span>
            </div>

            {showDetails ? (
              <div className="mt-2 space-y-1">
                {preview ? <CriterionLine label="Entry" criterion={node.entryCriterion} /> : null}

                <DrillLine label="Regression" drill={node.drills?.regression ?? null} />
                <DrillLine label="Current" drill={node.drills?.current ?? null} />
                <DrillLine label="Progression" drill={node.drills?.progression ?? null} />

                {exitMetric ? (
                  <div className="mt-2 text-xs text-neutral">
                    Exit target: {exitMetric.value} {exitMetric.metric} on {exitMetric.exerciseId}
                    {best !== null ? ` · best logged: ${best}` : ''}
                  </div>
                ) : null}

                {node.stopConditions && node.stopConditions.length > 0 ? (
                  <ul className="mt-2 list-disc space-y-0.5 pl-4 text-xs text-neutral">
                    {node.stopConditions.map((sc) => (
                      <li key={sc}>{sc}</li>
                    ))}
                  </ul>
                ) : null}

                {!preview && onLogExposure ? (
                  <button
                    type="button"
                    onClick={() => onLogExposure(node)}
                    className="mt-3 flex h-12 w-full items-center justify-center rounded-2xl bg-gradient-to-br from-accent to-accent-2 text-sm font-semibold text-bg accent-glow"
                  >
                    Log exposure
                  </button>
                ) : null}

                {!preview && readyToAdvance && onAdvance ? (
                  <div className="mt-3 rounded-2xl border border-accent/40 bg-accent/10 p-3">
                    <p className="text-sm text-text">
                      The exit target for this step has been reached. Ready to move to the next
                      step whenever you are.
                    </p>
                    <button
                      type="button"
                      onClick={onAdvance}
                      className="mt-2 flex h-12 w-full items-center justify-center rounded-2xl bg-gradient-to-br from-accent to-accent-2 text-sm font-semibold text-bg accent-glow"
                    >
                      Advance to next step
                    </button>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        )
      })}
    </div>
  )
}

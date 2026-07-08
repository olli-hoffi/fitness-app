import { Sheet } from './Sheet'
import { useExercises, exerciseName } from '../lib/useExercises'

interface ExerciseSheetProps {
  exerciseId: string | null
  onClose: () => void
  // tapping a substitution opens that exercise instead
  onOpenExercise?: (id: string) => void
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-4">
      <h3 className="mb-1 text-xs font-medium uppercase tracking-wide text-neutral">{title}</h3>
      {children}
    </div>
  )
}

// The exercise reference sheet: setup, execution, common mistakes and
// substitutions. Substitutions are ids; each is a tappable chip.
export function ExerciseSheet({ exerciseId, onClose, onOpenExercise }: ExerciseSheetProps) {
  const exercises = useExercises()
  const ex = exerciseId ? exercises[exerciseId] : null

  return (
    <Sheet
      open={exerciseId !== null}
      onClose={onClose}
      title={ex ? ex.name : exerciseId ? exerciseName(exercises, exerciseId) : ''}
    >
      {!ex ? (
        <p className="text-sm text-neutral">No reference for this movement yet.</p>
      ) : (
        <div>
          {ex.equipment && ex.equipment.length > 0 ? (
            <p className="mb-4 text-sm text-neutral">{ex.equipment.join(', ')}</p>
          ) : null}

          {ex.setup ? (
            <Section title="Setup">
              <p className="text-sm text-text">{ex.setup}</p>
            </Section>
          ) : null}

          {ex.execution ? (
            <Section title="Execution">
              <p className="text-sm text-text">{ex.execution}</p>
            </Section>
          ) : null}

          {ex.commonMistakes && ex.commonMistakes.length > 0 ? (
            <Section title="Common mistakes">
              <ul className="list-disc space-y-1 pl-5 text-sm text-text">
                {ex.commonMistakes.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            </Section>
          ) : null}

          {ex.progressionRule ? (
            <Section title="Progression">
              <p className="text-sm text-text">{ex.progressionRule}</p>
            </Section>
          ) : null}

          {ex.substitutions && ex.substitutions.length > 0 ? (
            <Section title="Substitutions">
              <div className="flex flex-wrap gap-2">
                {ex.substitutions.map((sid) => (
                  <button
                    key={sid}
                    type="button"
                    onClick={() => onOpenExercise?.(sid)}
                    className="rounded-full px-3 py-2 text-sm text-text glass"
                  >
                    {exerciseName(exercises, sid)}
                  </button>
                ))}
              </div>
            </Section>
          ) : null}
        </div>
      )}
    </Sheet>
  )
}

import { useEffect, useState } from 'react'
import { api } from './api'
import type { ExerciseMap } from './types'

// Module-level cache: the exercise library is static content, so fetch it once
// and share it across every screen that names an exercise.
let cache: ExerciseMap | null = null
let inflight: Promise<ExerciseMap> | null = null

function load(): Promise<ExerciseMap> {
  if (cache) return Promise.resolve(cache)
  if (!inflight) {
    inflight = api.get<ExerciseMap>('/api/content/exercises').then((map) => {
      cache = map
      return map
    })
  }
  return inflight
}

export function useExercises(): ExerciseMap {
  const [map, setMap] = useState<ExerciseMap>(cache ?? {})

  useEffect(() => {
    let cancelled = false
    load().then((loaded) => {
      if (!cancelled) setMap(loaded)
    })
    return () => {
      cancelled = true
    }
  }, [])

  return map
}

// Human-readable exercise name, falling back to a de-kebab-cased id so the UI
// never shows a raw slug even before the library has loaded.
export function exerciseName(map: ExerciseMap, id: string): string {
  const ex = map[id]
  if (ex?.name) return ex.name
  return id
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
}

import { lazy, Suspense, useEffect, useState } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { TabBar } from './components/TabBar'
import { api } from './lib/api'
import type { Baseline } from './lib/types'
import { Wizard } from './screens/onboarding/Wizard'
import { Summary } from './screens/onboarding/Summary'
import { Today } from './screens/Today'
import { PlanWeek } from './screens/PlanWeek'
import { Workout } from './screens/Workout'
import { Skills } from './screens/Skills'
import { NutritionDay } from './screens/NutritionDay'
import { Progress } from './screens/Progress'
import { Settings } from './screens/Settings'

// Dev-only styleguide. Lazy so it never enters the production bundle.
const Styleguide = import.meta.env.DEV ? lazy(() => import('./screens/Styleguide')) : null

// Boot no longer forces the wizard. A missing baseline still lets the app
// render: every screen has an empty state, and onboarding stays reachable on
// demand from the Today empty state and Settings.
type BootState = 'loading' | 'ready'

function useBoot(): BootState {
  const [state, setState] = useState<BootState>('loading')

  useEffect(() => {
    let cancelled = false

    // We only wait to know the request resolved; a null/404 baseline is fine.
    api
      .get<Baseline>('/api/baseline')
      .catch(() => null)
      .finally(() => {
        if (!cancelled) setState('ready')
      })

    return () => {
      cancelled = true
    }
  }, [])

  return state
}

function AppRoutes({ boot }: { boot: BootState }) {
  if (boot === 'loading') {
    return <div className="p-4 text-neutral">Loading...</div>
  }

  return (
    <Routes>
      <Route path="/onboarding/*" element={<Wizard />} />
      <Route path="/summary" element={<Summary />} />
      <Route path="/" element={<Today />} />
      <Route path="/plan" element={<PlanWeek />} />
      <Route path="/skills" element={<Skills />} />
      <Route path="/nutrition" element={<NutritionDay />} />
      <Route path="/progress" element={<Progress />} />
      <Route path="/workout/:sessionId" element={<Workout />} />
      <Route path="/settings" element={<Settings />} />
      {Styleguide ? (
        <Route
          path="/kit"
          element={
            <Suspense fallback={<div className="p-4 text-neutral">Loading kit...</div>}>
              <Styleguide />
            </Suspense>
          }
        />
      ) : null}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

function App() {
  const boot = useBoot()
  const location = useLocation()
  const showTabBar =
    boot === 'ready' &&
    !location.pathname.startsWith('/onboarding') &&
    location.pathname !== '/summary'

  return (
    <div className="mx-auto min-h-screen max-w-[430px] pb-28">
      <AppRoutes boot={boot} />
      {showTabBar ? <TabBar /> : null}
    </div>
  )
}

export default App

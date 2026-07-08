import type { ReactNode } from 'react'
import { NavLink } from 'react-router-dom'

function Icon({ path }: { path: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden
    >
      {path}
    </svg>
  )
}

const TABS: Array<{ to: string; label: string; icon: ReactNode }> = [
  { to: '/', label: 'Today', icon: <Icon path={<><path d="M4 10.5 12 4l8 6.5" /><path d="M6 9.5V20h12V9.5" /></>} /> },
  { to: '/plan', label: 'Plan', icon: <Icon path={<><rect x="4" y="5" width="16" height="16" rx="2.5" /><path d="M4 9.5h16M8 3v4M16 3v4" /></>} /> },
  { to: '/skills', label: 'Skills', icon: <Icon path={<><path d="M12 3 4 7.5v9L12 21l8-4.5v-9L12 3Z" /><path d="M12 12v9M4 7.5 12 12l8-4.5" /></>} /> },
  { to: '/nutrition', label: 'Food', icon: <Icon path={<><path d="M6 3v7a3 3 0 0 0 6 0V3M9 3v18" /><path d="M17 3c-1.5 1-2.5 3-2.5 6s1 4.5 2.5 5v7" /></>} /> },
  { to: '/progress', label: 'Progress', icon: <Icon path={<><path d="M4 19V5M4 15l4-4 4 3 8-8" /><path d="M20 6v4h-4" /></>} /> },
]

// Floating glass tab bar with an active-tab pill in the accent green.
export function TabBar() {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2">
      <div className="mx-auto flex max-w-[398px] items-center gap-1 rounded-full glass p-1.5">
        {TABS.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.to === '/'}
            className={({ isActive }) =>
              `flex h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-full text-[10px] font-medium transition-colors ${
                isActive
                  ? 'bg-gradient-to-br from-accent to-accent-2 text-bg'
                  : 'text-neutral'
              }`
            }
          >
            {tab.icon}
            <span>{tab.label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  )
}

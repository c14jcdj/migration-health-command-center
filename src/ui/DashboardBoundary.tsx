import type { ReactNode } from 'react'
import { useDashboard } from '../app/store'

// Gates the app on data load: children only mount once data is ready, so every
// consumer of useDashboard() can assume accounts/channels are populated.
export function DashboardBoundary({ children }: { children: ReactNode }) {
  const { status, error, refetch } = useDashboard()

  if (status === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center text-slate-500">
        <span>Loading platform data…</span>
      </div>
    )
  }

  if (status === 'error') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 text-slate-600">
        <p>Couldn’t load platform data{error ? `: ${error.message}` : ''}.</p>
        <button
          type="button"
          onClick={refetch}
          className="rounded bg-slate-800 px-4 py-2 text-white hover:bg-slate-700"
        >
          Retry
        </button>
      </div>
    )
  }

  return <>{children}</>
}

import { useDashboard } from '../app/store'

export function DemoControls() {
  const { currentDay, advanceDay, reset } = useDashboard()
  const dayIntoMigration = Math.max(0, currentDay - 28)
  return (
    <div className="flex items-center gap-3 border-b border-slate-200 bg-white p-3">
      <span className="text-sm font-medium">Migration day +{dayIntoMigration}</span>
      <button onClick={advanceDay} className="rounded bg-blue-600 px-3 py-1 text-sm font-medium text-white hover:bg-blue-700">
        Advance day ▶
      </button>
      <button onClick={reset} className="rounded border border-slate-300 px-3 py-1 text-sm">
        Reset
      </button>
    </div>
  )
}

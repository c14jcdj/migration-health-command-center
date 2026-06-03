import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useDashboard } from '../app/store'
import { useWorkflow } from '../app/workflow'
import type { HealthStatus } from '../domain/types'

export type PortfolioFilter = 'all' | 'healthy' | 'attention' | 'at-risk' | 'working'

const STATUS_COLOR: Record<HealthStatus, string> = {
  healthy: 'bg-emerald-500',
  watch: 'bg-amber-400',
  'at-risk': 'bg-orange-500',
  critical: 'bg-red-600',
}

type SortMode = 'default' | 'worst' | 'best'

function matchesHealthFilter(status: HealthStatus, filter: PortfolioFilter): boolean {
  switch (filter) {
    case 'healthy':
      return status === 'healthy'
    case 'attention':
      return status !== 'healthy'
    case 'at-risk':
      return status === 'at-risk' || status === 'critical'
    default:
      return true
  }
}

export function PortfolioBoard({ filter = 'all' }: { filter?: PortfolioFilter }) {
  const { assessments } = useDashboard()
  const { statuses, statusFor } = useWorkflow()
  const [sort, setSort] = useState<SortMode>('default')

  const ordered = useMemo(() => {
    const base = assessments.filter((a) =>
      filter === 'working'
        ? a.health.status !== 'healthy' && statusFor(a.advertiser.id) === 'working'
        : matchesHealthFilter(a.health.status, filter),
    )
    if (sort === 'default') return base
    const copy = [...base]
    copy.sort((a, b) =>
      sort === 'worst' ? a.health.score - b.health.score : b.health.score - a.health.score,
    )
    return copy
    // statuses is included so the "working" filter recomputes when a status changes.
  }, [assessments, sort, filter, statuses, statusFor])

  return (
    <section className="p-4">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          Retailers ({ordered.length})
        </h2>
        <label className="text-xs text-slate-500">
          <span className="mr-2">Sort</span>
          <select
            aria-label="Sort accounts"
            value={sort}
            onChange={(e) => setSort(e.target.value as SortMode)}
            className="rounded border border-slate-300 px-2 py-1 text-sm text-slate-700"
          >
            <option value="default">Default</option>
            <option value="worst">Health: worst first</option>
            <option value="best">Health: best first</option>
          </select>
        </label>
      </div>
      {ordered.length === 0 ? (
        <p className="text-sm text-slate-500">No retailers match this filter.</p>
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
          {ordered.map((a) => (
            <Link
              key={a.advertiser.id}
              to={`/retailers/${a.advertiser.id}`}
              data-testid="account-tile"
              data-score={a.health.score}
              className="block rounded-lg border border-slate-200 p-3 text-left hover:border-slate-400"
            >
              <div className={`mb-2 h-2 w-full rounded ${STATUS_COLOR[a.health.status]}`} />
              <div className="truncate text-sm font-medium">{a.advertiser.name}</div>
              <div className="text-xs text-slate-500">{a.health.status} · {a.health.score}</div>
            </Link>
          ))}
        </div>
      )}
    </section>
  )
}

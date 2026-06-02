import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useDashboard } from '../app/store'
import type { HealthStatus } from '../domain/types'

const STATUS_COLOR: Record<HealthStatus, string> = {
  healthy: 'bg-emerald-500',
  watch: 'bg-amber-400',
  'at-risk': 'bg-orange-500',
  critical: 'bg-red-600',
}

const fmt = (n: number) => `$${Math.round(n).toLocaleString()}`

type SortMode = 'default' | 'worst' | 'best'

export function PortfolioBoard() {
  const { assessments } = useDashboard()
  const [sort, setSort] = useState<SortMode>('default')

  const totalAtRisk = assessments.reduce((s, a) => s + a.health.dollarsAtRisk, 0)

  const ordered = useMemo(() => {
    if (sort === 'default') return assessments
    const copy = [...assessments]
    copy.sort((a, b) =>
      sort === 'worst' ? a.health.score - b.health.score : b.health.score - a.health.score,
    )
    return copy
  }, [assessments, sort])

  return (
    <section className="p-4">
      <div className="mb-4 flex items-end justify-between">
        <div>
          <div className="text-sm uppercase tracking-wide text-slate-500">Total revenue at risk</div>
          <div className="text-3xl font-bold text-red-600">{fmt(totalAtRisk)}</div>
        </div>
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
    </section>
  )
}

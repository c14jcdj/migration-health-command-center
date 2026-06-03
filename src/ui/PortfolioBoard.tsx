import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useDashboard } from '../app/store'
import { useWorkflow } from '../app/workflow'
import { formatDate } from '../app/dates'
import type { HealthStatus } from '../domain/types'

export type PortfolioFilter = 'all' | 'healthy' | 'attention' | 'at-risk' | 'working'

const STATUS_COLOR: Record<HealthStatus, string> = {
  healthy: 'bg-emerald-500',
  watch: 'bg-amber-400',
  'at-risk': 'bg-orange-500',
  critical: 'bg-red-600',
}

const STATUS_LABEL: Record<HealthStatus, string> = {
  healthy: 'Healthy',
  watch: 'Watch',
  'at-risk': 'At risk',
  critical: 'Critical',
}

const STATUS_TEXT: Record<HealthStatus, string> = {
  healthy: 'text-emerald-600',
  watch: 'text-amber-600',
  'at-risk': 'text-orange-600',
  critical: 'text-red-600',
}

const fmtMoney = (n: number) => `$${Math.round(n).toLocaleString()}`

// Monogram avatar — a logo-shaped stand-in. Cool-toned tints only, so they never
// collide with the status colors (green/amber/orange/red).
const AVATAR_TINTS = [
  'bg-indigo-100 text-indigo-700',
  'bg-violet-100 text-violet-700',
  'bg-sky-100 text-sky-700',
  'bg-fuchsia-100 text-fuchsia-700',
  'bg-cyan-100 text-cyan-700',
  'bg-slate-100 text-slate-700',
]

function avatarTint(name: string): string {
  let h = 0
  for (let i = 0; i < name.length; i++) h = (h + name.charCodeAt(i)) % AVATAR_TINTS.length
  return AVATAR_TINTS[h]
}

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
  const { tickets, statusFor } = useWorkflow()
  const [query, setQuery] = useState('')

  const ordered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return assessments
      .filter((a) => {
        const passesFilter =
          filter === 'working'
            ? a.health.status !== 'healthy' && statusFor(a.advertiser.id) === 'working'
            : matchesHealthFilter(a.health.status, filter)
        const passesSearch = q === '' || a.advertiser.name.toLowerCase().includes(q)
        return passesFilter && passesSearch
      })
      // Default order: unhealthy first (lowest health score at the top).
      .sort((a, b) => a.health.score - b.health.score)
    // tickets is included so the "working" filter recomputes when a ticket changes.
  }, [assessments, query, filter, tickets, statusFor])

  return (
    <section className="p-4">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          Retailers ({ordered.length})
        </h2>
        <input
          type="search"
          aria-label="Search retailers"
          placeholder="Search retailers…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-48 rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-700 focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
        />
      </div>
      {ordered.length === 0 ? (
        <p className="text-sm text-slate-500">No retailers match.</p>
      ) : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-4">
          {ordered.map((a) => (
            <Link
              key={a.advertiser.id}
              to={`/retailers/${a.advertiser.id}`}
              data-testid="account-tile"
              data-score={a.health.score}
              className="group block rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition duration-150 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md"
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
                  <span className={`h-2 w-2 rounded-full ${STATUS_COLOR[a.health.status]}`} />
                  {STATUS_LABEL[a.health.status]}
                  {statusFor(a.advertiser.id) === 'working' && (
                    <span className="ml-1 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                      Working
                    </span>
                  )}
                </span>
                <span className={`text-lg font-bold tabular-nums ${STATUS_TEXT[a.health.status]}`}>{a.health.score}</span>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-bold ${avatarTint(a.advertiser.name)}`}
                >
                  {a.advertiser.name.charAt(0)}
                </span>
                <span className="truncate font-semibold text-slate-900">{a.advertiser.name}</span>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full ${STATUS_COLOR[a.health.status]}`}
                  style={{ width: `${a.health.score}%` }}
                />
              </div>
              <div className="mt-2 text-xs">
                {a.health.dollarsAtRisk > 0 ? (
                  <span className="font-medium text-red-600">{fmtMoney(a.health.dollarsAtRisk)} at risk</span>
                ) : (
                  <span className="text-slate-400">No revenue at risk</span>
                )}
              </div>
              <div className="mt-1 text-xs text-slate-400">Migrated {formatDate(a.advertiser.goLiveDate)}</div>
            </Link>
          ))}
        </div>
      )}
    </section>
  )
}

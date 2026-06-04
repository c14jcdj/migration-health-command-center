import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useDashboard } from '../app/store'
import { hasExpiringToken, isStale, hasVolumeDrop, lastPulledAt } from '../app/pipeline'
import { formatDate } from '../app/dates'
import type { HealthStatus, AccountAssessment } from '../domain/types'

export type AccountFilter = 'all' | 'healthy' | 'attention' | 'expiring' | 'stale' | 'volume-drop'

export const STATUS_COLOR: Record<HealthStatus, string> = {
  healthy: 'bg-emerald-500',
  watch: 'bg-amber-400',
  'at-risk': 'bg-orange-500',
  critical: 'bg-red-600',
}
export const STATUS_LABEL: Record<HealthStatus, string> = {
  healthy: 'Healthy', watch: 'Watch', 'at-risk': 'At risk', critical: 'Critical',
}
export const STATUS_TEXT: Record<HealthStatus, string> = {
  healthy: 'text-emerald-600', watch: 'text-amber-600', 'at-risk': 'text-orange-600', critical: 'text-red-600',
}

function lastPulledLabel(a: AccountAssessment): string {
  const iso = lastPulledAt(a)
  return iso ? formatDate(iso) : '—'
}

function matches(a: AccountAssessment, filter: AccountFilter): boolean {
  switch (filter) {
    case 'healthy': return a.health.status === 'healthy'
    case 'attention': return a.health.status !== 'healthy'
    case 'expiring': return hasExpiringToken(a)
    case 'stale': return isStale(a)
    case 'volume-drop': return hasVolumeDrop(a)
    default: return true
  }
}

export function AccountBoard({ filter = 'all' }: { filter?: AccountFilter }) {
  const { accounts } = useDashboard()
  const [query, setQuery] = useState('')

  const ordered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return accounts
      .filter((a) => matches(a, filter) && (q === '' || a.account.handle.toLowerCase().includes(q) || a.account.displayName.toLowerCase().includes(q)))
      .sort((a, b) => a.health.score - b.health.score)
  }, [accounts, query, filter])

  return (
    <section className="p-4">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          Creator accounts ({ordered.length})
        </h2>
        <input
          type="search"
          aria-label="Search accounts"
          placeholder="Search accounts…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-48 rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-700 focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
        />
      </div>
      {ordered.length === 0 ? (
        <p className="text-sm text-slate-500">No accounts match.</p>
      ) : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-4">
          {ordered.map((a) => (
            <Link
              key={a.account.id}
              to={`/accounts/${a.account.id}`}
              data-testid="account-tile"
              data-score={a.health.score}
              className="group block rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition duration-150 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md"
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
                  <span className={`h-2 w-2 rounded-full ${STATUS_COLOR[a.health.status]}`} />
                  {STATUS_LABEL[a.health.status]}
                </span>
                <span className={`text-lg font-bold tabular-nums ${STATUS_TEXT[a.health.status]}`}>{a.health.score}</span>
              </div>
              <div className="truncate font-semibold text-slate-900">{a.account.handle}</div>
              <div className="mt-1 flex flex-wrap gap-1">
                {[...new Set(a.connections.map((c) => c.channel))].map((ch) => (
                  <span key={ch} className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">{ch}</span>
                ))}
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div className={`h-full rounded-full ${STATUS_COLOR[a.health.status]}`} style={{ width: `${a.health.score}%` }} />
              </div>
              <div className="mt-2 truncate text-xs text-slate-500">{a.diagnosis.rootCause?.detail ?? 'All signals nominal'}</div>
              <div className="mt-1 text-xs text-slate-400">Last pulled {lastPulledLabel(a)}</div>
            </Link>
          ))}
        </div>
      )}
    </section>
  )
}

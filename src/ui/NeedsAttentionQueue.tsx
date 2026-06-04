import { Link } from 'react-router-dom'
import { useDashboard } from '../app/store'
import { sortByHealth } from '../app/pipeline'
import { STATUS_TEXT } from './AccountBoard'

export function NeedsAttentionQueue() {
  const { accounts } = useDashboard()
  const ordered = sortByHealth(accounts).filter((a) => a.health.status !== 'healthy')

  return (
    <section className="p-4">
      <h2 className="mb-2 text-lg font-semibold">Needs attention</h2>
      {ordered.length === 0 && <p className="text-sm text-slate-500">All accounts healthy.</p>}
      <ul className="divide-y divide-slate-100">
        {ordered.map((a) => (
          <li key={a.account.id}>
            <Link to={`/accounts/${a.account.id}`} className="flex w-full justify-between py-2 text-left hover:bg-slate-50">
              <span className="min-w-0">
                <span className="font-medium">{a.account.handle}</span>
                <div className="truncate text-xs text-slate-500">{a.diagnosis.rootCause?.detail ?? ''}</div>
              </span>
              <span className={`font-semibold tabular-nums ${STATUS_TEXT[a.health.status]}`}>{a.health.score}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

import { Link } from 'react-router-dom'
import { useDashboard } from '../app/store'
import { STATUS_COLOR, STATUS_LABEL, STATUS_TEXT } from './AccountBoard'

const pct = (x: number) => `${Math.round(x * 100)}%`

export function PlatformHealthGrid() {
  const { channels } = useDashboard()
  return (
    <section className="p-4">
      <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-slate-500">Platform health</h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {channels.map((c) => (
          <Link
            key={c.channel}
            to={`/platforms/${c.channel}`}
            data-testid="platform-tile"
            className="block rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
          >
            <div className="mb-2 flex items-center justify-between">
              <span className="font-semibold text-slate-900">{c.channel}</span>
              <span className={`text-lg font-bold tabular-nums ${STATUS_TEXT[c.health.status]}`}>{c.health.score}</span>
            </div>
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
              <span className={`h-2 w-2 rounded-full ${STATUS_COLOR[c.health.status]}`} />
              {STATUS_LABEL[c.health.status]}
            </div>
            <dl className="mt-3 space-y-1 text-xs text-slate-500">
              <div className="flex justify-between"><dt>Valid connections</dt><dd>{pct(c.validPct)}</dd></div>
              <div className="flex justify-between"><dt>Refresh failures</dt><dd>{pct(c.refreshFailureRate)}</dd></div>
              <div className="flex justify-between"><dt>Error rate</dt><dd>{pct(c.errorRate)}</dd></div>
              <div className="flex justify-between"><dt>Quota used</dt><dd>{pct(c.quotaUsedPct)}</dd></div>
            </dl>
          </Link>
        ))}
      </div>
    </section>
  )
}

import { Link, useParams } from 'react-router-dom'
import { useChannel, useDashboard } from '../app/store'
import { STATUS_COLOR, STATUS_LABEL, STATUS_TEXT } from './AccountBoard'

const pct = (x: number) => `${Math.round(x * 100)}%`

export function PlatformPage() {
  const { channel } = useParams()
  const c = useChannel(channel)
  const { accounts } = useDashboard()
  if (!c) {
    return (
      <div className="p-6">
        <p className="text-slate-600">Platform not found.</p>
        <Link to="/platforms" className="text-brand underline">Back to platforms</Link>
      </div>
    )
  }
  const affected = accounts.filter((a) => c.accountIds.includes(a.account.id))
  const codes = Object.entries(c.errorCodes)

  return (
    <div className="p-4">
      <Link to="/platforms" className="text-sm text-brand underline">← Platform health</Link>
      <div className="mt-2 flex items-center justify-between">
        <h1 className="text-xl font-bold text-slate-900">{c.channel}</h1>
        <div className="text-right">
          <div className={`text-3xl font-bold ${STATUS_TEXT[c.health.status]}`}>{c.health.score}</div>
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
            <span className={`h-2 w-2 rounded-full ${STATUS_COLOR[c.health.status]}`} />
            {STATUS_LABEL[c.health.status]}
          </div>
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-4">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Connection validity</h2>
          <dl className="space-y-1 text-sm text-slate-600">
            <div className="flex justify-between"><dt>Connections</dt><dd>{c.connectionCount}</dd></div>
            <div className="flex justify-between"><dt>Valid</dt><dd>{pct(c.validPct)}</dd></div>
            <div className="flex justify-between"><dt>Refresh failure rate</dt><dd>{pct(c.refreshFailureRate)}</dd></div>
            <div className="flex justify-between"><dt>Quota used</dt><dd>{pct(c.quotaUsedPct)}</dd></div>
          </dl>
          {c.quotaSeries.length > 0 && (
            <div className="mt-3">
              <div className="mb-1 text-xs text-slate-500">Quota usage (trailing {c.quotaSeries.length}d)</div>
              <div className="flex h-12 items-end gap-0.5" data-testid="quota-trend">
                {c.quotaSeries.map((q) => (
                  <div
                    key={q.day}
                    title={`${q.day}: ${Math.round(q.usedPct * 100)}%`}
                    className={`w-2 rounded-sm ${q.usedPct >= 1 ? 'bg-red-500' : q.usedPct >= 0.8 ? 'bg-amber-400' : 'bg-emerald-400'}`}
                    style={{ height: `${Math.max(4, Math.round(q.usedPct * 48))}px` }}
                  />
                ))}
              </div>
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-4">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Service error codes</h2>
          {codes.length === 0 ? (
            <p className="text-sm text-slate-500">No service errors.</p>
          ) : (
            <ul className="space-y-1 text-sm">
              {codes.map(([code, n]) => (
                <li key={code} className="flex justify-between"><span className="font-mono text-slate-700">{code}</span><span className="text-slate-500">{n}</span></li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="mt-4 rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Accounts affected on {c.channel}</h2>
        {affected.length === 0 ? (
          <p className="text-sm text-slate-500">No unhealthy accounts on this platform.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {affected.map((a) => (
              <li key={a.account.id}>
                <Link to={`/accounts/${a.account.id}`} className="flex justify-between py-2 hover:bg-slate-50">
                  <span className="font-medium">{a.account.handle}</span>
                  <span className="text-xs text-slate-500">{a.diagnosis.rootCause?.detail ?? ''}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

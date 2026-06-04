import { Link, useParams } from 'react-router-dom'
import { useAccount } from '../app/store'
import { lastPulledAt } from '../app/pipeline'
import { SIGNAL_LABEL } from '../domain/types'
import { formatDate, daysUntil, daysSince } from '../app/dates'
import { STATUS_COLOR, STATUS_LABEL, STATUS_TEXT } from './AccountBoard'

const sevColor = (s: number) => (s >= 0.66 ? 'bg-red-500' : s >= 0.33 ? 'bg-orange-400' : s >= 0.1 ? 'bg-amber-300' : 'bg-emerald-400')

export function AccountPage() {
  const { id } = useParams()
  const a = useAccount(id)
  if (!a) {
    return (
      <div className="p-6">
        <p className="text-slate-600">Account not found.</p>
        <Link to="/" className="text-brand underline">Back to accounts</Link>
      </div>
    )
  }
  const recentPosts = [...a.posts].sort((p, q) => daysSince(p.postDate) - daysSince(q.postDate)).slice(0, 12)
  const lastPulled = lastPulledAt(a)

  return (
    <div className="p-4">
      <Link to="/" className="text-sm text-brand underline">← Creator accounts</Link>
      <div className="mt-2 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">{a.account.handle}</h1>
          <p className="text-sm text-slate-500">
            {a.account.displayName} · {a.account.owner} · {a.account.followers === null ? 'followers unknown' : `${a.account.followers.toLocaleString()} followers`} · last pulled {lastPulled ? formatDate(lastPulled) : '—'}
          </p>
        </div>
        <div className="text-right">
          <div className={`text-3xl font-bold ${STATUS_TEXT[a.health.status]}`}>{a.health.score}</div>
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
            <span className={`h-2 w-2 rounded-full ${STATUS_COLOR[a.health.status]}`} />
            {STATUS_LABEL[a.health.status]}
          </div>
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-4">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Connections</h2>
          <ul className="divide-y divide-slate-100">
            {a.connections.map((c) => (
              <li key={c.id} className="flex items-center justify-between py-2 text-sm">
                <span className="font-medium text-slate-800">{c.channel}</span>
                <span className="text-xs text-slate-500">
                  {c.invalid || !c.active ? <span className="text-red-600">invalid</span> : 'valid'}
                  {' · '}token {daysUntil(c.tokenExpiresAt) < 0 ? 'expired' : `${daysUntil(c.tokenExpiresAt)}d left`}
                  {' · '}synced {daysSince(c.lastConnectionSyncedAt)}d ago
                  {c.serviceErrorCode ? <span className="text-red-600"> · {c.serviceErrorCode}</span> : null}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-4">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Signals</h2>
          <ul className="space-y-2">
            {a.diagnosis.signals.map((s) => (
              <li key={s.kind} data-testid="signal-row">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-slate-700">{SIGNAL_LABEL[s.kind]}</span>
                  <span className="text-xs text-slate-500">{s.detail}</span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div className={`h-full rounded-full ${sevColor(s.severity)}`} style={{ width: `${Math.round(s.severity * 100)}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="mt-4 rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Recent posts</h2>
        <table className="w-full text-left text-sm">
          <thead className="text-xs uppercase text-slate-400">
            <tr>
              <th className="py-1">Posted</th><th>Channel</th><th>Impr.</th><th>Eng.</th><th>Analytics</th><th>Flags</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {recentPosts.map((p) => (
              <tr key={p.id}>
                <td className="py-1">{formatDate(p.postDate)}</td>
                <td>{p.channel}</td>
                <td className={p.impressions === 0 ? 'text-red-600' : ''}>{p.impressions.toLocaleString()}</td>
                <td>{Math.round(p.engagementRate * 100)}%</td>
                <td>{p.analyticsUpdated ? formatDate(p.analyticsUpdated) : <span className="text-red-600">missing</span>}</td>
                <td className="text-xs text-slate-500">
                  {p.deleted ? 'deleted ' : ''}{p.expectsMedia && !p.hasMedia ? 'no-media' : ''}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  )
}

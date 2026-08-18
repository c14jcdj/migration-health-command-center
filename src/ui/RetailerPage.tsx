import { Link, useParams } from 'react-router-dom'
import { useDashboard } from '../app/store'
import { useWorkflow } from '../app/workflow'
import { formatDate, daysSince } from '../app/dates'
import type { HealthStatus } from '../domain/types'
import { AccountDrilldown } from './AccountDrilldown'

const fmtMoney = (n: number) => `$${Math.round(n).toLocaleString()}`

const STATUS_BADGE: Record<HealthStatus, string> = {
  healthy: 'bg-emerald-100 text-emerald-800',
  watch: 'bg-amber-100 text-amber-800',
  'at-risk': 'bg-orange-100 text-orange-800',
  critical: 'bg-red-100 text-red-800',
}

export function RetailerPage() {
  const { id } = useParams()
  const { assessments } = useDashboard()
  const { ticketsFor, createTicket, resolveTicket } = useWorkflow()
  const a = assessments.find((x) => x.advertiser.id === id)

  if (!a) {
    return (
      <div className="p-6">
        <Link to="/" className="text-sm text-brand hover:underline">
          ← Back to portfolio
        </Link>
        <p className="mt-4 text-slate-600">Retailer not found.</p>
      </div>
    )
  }

  const migratedPartners = a.facts.partners.filter((p) => p.migrated).length
  const migratedOn = formatDate(a.advertiser.goLiveDate)
  const migratedDaysAgo = daysSince(a.advertiser.goLiveDate)
  const tickets = ticketsFor(a.advertiser.id)
  const tag = a.advertiser.name.toLowerCase().replace(/\s+/g, '-')

  const metrics: { label: string; value: string; danger?: boolean }[] = [
    { label: 'Annual contract value', value: fmtMoney(a.advertiser.contractValue) },
    { label: 'Health score', value: `${a.health.score} / 100` },
    { label: 'Revenue at risk', value: fmtMoney(a.health.dollarsAtRisk), danger: a.health.dollarsAtRisk > 0 },
    { label: 'Migrated', value: `${migratedOn} · ${migratedDaysAgo} days ago` },
    { label: 'Partners migrated', value: `${migratedPartners} / ${a.facts.partners.length}` },
    { label: 'Catalog items live', value: a.facts.catalogItemCountPost.toLocaleString() },
  ]

  const mailto = `mailto:${a.advertiser.amEmail}?subject=${encodeURIComponent(
    `Migration check-in: ${a.advertiser.name}`,
  )}`

  return (
    <div className="p-4 sm:p-6">
      <Link to="/" className="text-sm text-brand hover:underline">
        ← Back to portfolio
      </Link>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold">{a.advertiser.name}</h1>
        <span
          className={`rounded-full px-2 py-0.5 text-xs font-medium uppercase ${STATUS_BADGE[a.health.status]}`}
        >
          {a.health.status}
        </span>
      </div>

      {a.health.status !== 'healthy' && (
        <div className="mt-4 rounded-lg border border-slate-200 bg-white p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Remediation</span>
              <span className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-500">#{tag}</span>
            </div>
            <button
              type="button"
              onClick={() => createTicket(a.advertiser.id)}
              className="cursor-pointer rounded bg-brand px-3 py-1 text-sm font-medium text-white hover:bg-brand-dark"
            >
              Create Jira ticket
            </button>
          </div>

          <ul className="mt-3 divide-y divide-slate-100">
            {tickets.length === 0 && (
              <li className="py-2 text-sm text-slate-400">No Jira tickets yet.</li>
            )}
            {tickets.map((t) => (
              <li key={t.id} className="flex items-center justify-between py-2">
                <a
                  href={`https://beaconpartners.atlassian.net/browse/${t.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sm font-medium text-brand hover:underline"
                >
                  {t.id}
                </a>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                      t.status === 'done' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {t.status === 'done' ? 'Done' : 'In Progress'}
                  </span>
                  {t.status === 'in_progress' && (
                    <button
                      type="button"
                      onClick={() => resolveTicket(a.advertiser.id, t.id)}
                      className="cursor-pointer rounded border border-slate-300 px-2 py-0.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Mark Done
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs uppercase tracking-wide text-slate-500">Account manager</div>
          <div className="mt-1 text-lg font-semibold">{a.advertiser.amOwner}</div>
          <a href={mailto} className="text-sm text-brand hover:underline">
            {a.advertiser.amEmail}
          </a>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:col-span-2">
          {metrics.map((m) => (
            <div key={m.label} className="rounded-lg border border-slate-200 bg-white p-3">
              <div className="text-xs text-slate-500">{m.label}</div>
              <div className={`text-lg font-semibold ${m.danger ? 'text-red-600' : 'text-slate-900'}`}>
                {m.value}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-4 rounded-lg border border-slate-200 bg-white">
        <AccountDrilldown assessment={a} />
      </div>
    </div>
  )
}

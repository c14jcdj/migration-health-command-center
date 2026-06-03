import { Link, useParams } from 'react-router-dom'
import { useDashboard } from '../app/store'
import { useWorkflow } from '../app/workflow'
import { dateForDay, formatDate } from '../app/dates'
import type { HealthStatus } from '../domain/types'
import { AccountDrilldown } from './AccountDrilldown'
import { WorkflowStages } from './WorkflowControl'

const fmtMoney = (n: number) => `$${Math.round(n).toLocaleString()}`

const STATUS_BADGE: Record<HealthStatus, string> = {
  healthy: 'bg-emerald-100 text-emerald-800',
  watch: 'bg-amber-100 text-amber-800',
  'at-risk': 'bg-orange-100 text-orange-800',
  critical: 'bg-red-100 text-red-800',
}

export function RetailerPage() {
  const { id } = useParams()
  const { assessments, currentDay } = useDashboard()
  const { statusFor, ticketFor, createTicket, resolveTicket } = useWorkflow()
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
  const dayIntoMigration = Math.max(0, currentDay - a.advertiser.goLiveDay)
  const goLiveDate = formatDate(dateForDay(a.advertiser.goLiveDay))
  const ticket = ticketFor(a.advertiser.id)
  const stage = statusFor(a.advertiser.id)

  const metrics: { label: string; value: string; danger?: boolean }[] = [
    { label: 'Annual contract value', value: fmtMoney(a.advertiser.contractValue) },
    { label: 'Health score', value: `${a.health.score} / 100` },
    { label: 'Revenue at risk', value: fmtMoney(a.health.dollarsAtRisk), danger: a.health.dollarsAtRisk > 0 },
    { label: 'Migrated', value: `${goLiveDate} · day +${dayIntoMigration}` },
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
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white p-3">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Remediation</span>
          <WorkflowStages status={stage} />
          {!ticket && (
            <button
              type="button"
              onClick={() => createTicket(a.advertiser.id)}
              className="cursor-pointer rounded bg-brand px-3 py-1 text-sm font-medium text-white hover:bg-brand-dark"
            >
              Create Jira ticket
            </button>
          )}
          {ticket && (
            <a
              href={`https://rakuten.atlassian.net/browse/${ticket.id}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-1 text-xs font-medium text-brand hover:bg-slate-50"
            >
              Tracked in Jira · {ticket.id} · {ticket.status === 'done' ? 'Done' : 'In Progress'}
            </a>
          )}
          {ticket && ticket.status === 'in_progress' && (
            <button
              type="button"
              onClick={() => resolveTicket(a.advertiser.id)}
              className="cursor-pointer rounded border border-slate-300 px-3 py-1 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Mark ticket Done
            </button>
          )}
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

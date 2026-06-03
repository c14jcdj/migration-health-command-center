import { useDashboard } from '../app/store'
import { useWorkflow } from '../app/workflow'
import type { PortfolioFilter } from './PortfolioBoard'

const fmtMoney = (n: number) => `$${Math.round(n).toLocaleString()}`

export function KpiStrip({
  active,
  onSelect,
}: {
  active: PortfolioFilter
  onSelect: (filter: PortfolioFilter) => void
}) {
  const { assessments } = useDashboard()
  const { statusFor } = useWorkflow()

  const total = assessments.length
  const healthy = assessments.filter((a) => a.health.status === 'healthy').length
  const needsAttention = total - healthy
  const beingWorked = assessments.filter(
    (a) => a.health.status !== 'healthy' && statusFor(a.advertiser.id) === 'working',
  ).length
  const revenueAtRisk = assessments.reduce((s, a) => s + a.health.dollarsAtRisk, 0)

  const kpis: { key: PortfolioFilter; label: string; value: string; tone: string }[] = [
    { key: 'all', label: 'Accounts migrating', value: String(total), tone: 'text-slate-900' },
    { key: 'healthy', label: 'Healthy', value: String(healthy), tone: 'text-emerald-600' },
    { key: 'attention', label: 'Needs attention', value: String(needsAttention), tone: 'text-orange-600' },
    { key: 'working', label: 'Work in progress', value: String(beingWorked), tone: 'text-brand' },
    {
      key: 'at-risk',
      label: 'Total revenue at risk',
      value: fmtMoney(revenueAtRisk),
      tone: revenueAtRisk > 0 ? 'text-red-600' : 'text-slate-900',
    },
  ]

  return (
    <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-3 lg:grid-cols-5">
      {kpis.map((k) => {
        const isActive = active === k.key
        return (
          <button
            key={k.key}
            type="button"
            data-testid="kpi-card"
            aria-pressed={isActive}
            onClick={() => onSelect(k.key)}
            className={`cursor-pointer rounded-lg border bg-white p-4 text-left transition hover:border-brand ${
              isActive ? 'border-brand ring-2 ring-brand' : 'border-slate-200'
            }`}
          >
            <div className="text-xs uppercase tracking-wide text-slate-500">{k.label}</div>
            <div className={`mt-1 text-2xl font-bold ${k.tone}`}>{k.value}</div>
          </button>
        )
      })}
    </div>
  )
}

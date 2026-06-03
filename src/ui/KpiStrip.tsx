import { useDashboard } from '../app/store'

const fmtMoney = (n: number) => `$${Math.round(n).toLocaleString()}`

export function KpiStrip() {
  const { assessments } = useDashboard()

  const total = assessments.length
  const healthy = assessments.filter((a) => a.health.status === 'healthy').length
  const needsAttention = total - healthy
  const revenueAtRisk = assessments.reduce((s, a) => s + a.health.dollarsAtRisk, 0)

  const kpis: { label: string; value: string; tone: string }[] = [
    { label: 'Accounts migrating', value: String(total), tone: 'text-slate-900' },
    { label: 'Healthy', value: String(healthy), tone: 'text-emerald-600' },
    { label: 'Needs attention', value: String(needsAttention), tone: 'text-orange-600' },
    { label: 'Total revenue at risk', value: fmtMoney(revenueAtRisk), tone: 'text-red-600' },
  ]

  return (
    <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-4">
      {kpis.map((k) => (
        <div
          key={k.label}
          data-testid="kpi-card"
          className="rounded-lg border border-slate-200 bg-white p-4"
        >
          <div className="text-xs uppercase tracking-wide text-slate-500">{k.label}</div>
          <div className={`mt-1 text-2xl font-bold ${k.tone}`}>{k.value}</div>
        </div>
      ))}
    </div>
  )
}

import { useDashboard } from '../app/store'
import { hasExpiringToken, isStale, hasVolumeDrop } from '../app/pipeline'
import type { AccountFilter } from './AccountBoard'

export function AccountKpiStrip({
  active, onSelect,
}: { active: AccountFilter; onSelect: (f: AccountFilter) => void }) {
  const { accounts } = useDashboard()
  const total = accounts.length
  const healthy = accounts.filter((a) => a.health.status === 'healthy').length
  const attention = total - healthy
  const expiring = accounts.filter(hasExpiringToken).length
  const stale = accounts.filter(isStale).length
  const volumeDrops = accounts.filter(hasVolumeDrop).length

  const kpis: { key: AccountFilter; label: string; value: number; tone: string }[] = [
    { key: 'all', label: 'Creator accounts', value: total, tone: 'text-slate-900' },
    { key: 'healthy', label: 'Healthy', value: healthy, tone: 'text-emerald-600' },
    { key: 'attention', label: 'Needs attention', value: attention, tone: 'text-orange-600' },
    { key: 'expiring', label: 'Tokens expiring ≤7d', value: expiring, tone: expiring > 0 ? 'text-amber-600' : 'text-slate-900' },
    { key: 'stale', label: 'Stale syncs', value: stale, tone: stale > 0 ? 'text-red-600' : 'text-slate-900' },
    { key: 'volume-drop', label: 'Silent volume drops', value: volumeDrops, tone: volumeDrops > 0 ? 'text-orange-600' : 'text-slate-900' },
  ]

  return (
    <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-3 lg:grid-cols-6">
      {kpis.map((k) => (
        <button
          key={k.key}
          type="button"
          data-testid="kpi-card"
          aria-pressed={active === k.key}
          onClick={() => onSelect(k.key)}
          className={`cursor-pointer rounded-lg border bg-white p-4 text-left transition hover:border-brand ${
            active === k.key ? 'border-brand ring-2 ring-brand' : 'border-slate-200'
          }`}
        >
          <div className="text-xs uppercase tracking-wide text-slate-500">{k.label}</div>
          <div className={`mt-1 text-2xl font-bold ${k.tone}`}>{k.value}</div>
        </button>
      ))}
    </div>
  )
}

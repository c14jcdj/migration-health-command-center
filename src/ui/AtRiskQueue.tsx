import { Link } from 'react-router-dom'
import { useDashboard } from '../app/store'
import { sortByRisk } from '../app/pipeline'

const fmt = (n: number) => `$${Math.round(n).toLocaleString()}`

export function AtRiskQueue() {
  const { assessments } = useDashboard()
  const risky = sortByRisk(assessments).filter((a) => a.health.status !== 'healthy')

  return (
    <section className="p-4">
      <h2 className="mb-2 text-lg font-semibold">At-risk queue</h2>
      {risky.length === 0 && <p className="text-sm text-slate-500">All accounts healthy.</p>}
      <ul className="divide-y divide-slate-100">
        {risky.map((a) => (
          <li key={a.advertiser.id}>
            <Link
              to={`/retailers/${a.advertiser.id}`}
              className="flex w-full justify-between py-2 text-left hover:bg-slate-50"
            >
              <span>
                <span className="font-medium">{a.advertiser.name}</span>
                <span className="ml-2 text-xs uppercase text-slate-500">{a.health.status}</span>
                <div className="text-xs text-slate-500">{a.diagnosis.rootCause?.detail ?? ''}</div>
              </span>
              <span className="font-semibold text-red-600">{fmt(a.health.dollarsAtRisk)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

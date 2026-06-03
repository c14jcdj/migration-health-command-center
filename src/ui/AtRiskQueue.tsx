import { Link } from 'react-router-dom'
import { useDashboard } from '../app/store'
import { useWorkflow } from '../app/workflow'
import { sortByRisk } from '../app/pipeline'
import { WorkflowBadge } from './WorkflowControl'

const fmt = (n: number) => `$${Math.round(n).toLocaleString()}`

export function AtRiskQueue() {
  const { assessments } = useDashboard()
  const { statusFor } = useWorkflow()

  const risky = sortByRisk(assessments).filter((a) => a.health.status !== 'healthy')
  // Stable sort keeps dollar order within groups; resolved accounts sink to the bottom.
  const ordered = [...risky].sort(
    (a, b) =>
      (statusFor(a.advertiser.id) === 'resolved' ? 1 : 0) -
      (statusFor(b.advertiser.id) === 'resolved' ? 1 : 0),
  )

  return (
    <section className="p-4">
      <h2 className="mb-2 text-lg font-semibold">At-risk queue</h2>
      {ordered.length === 0 && <p className="text-sm text-slate-500">All accounts healthy.</p>}
      <ul className="divide-y divide-slate-100">
        {ordered.map((a) => {
          const status = statusFor(a.advertiser.id)
          const resolved = status === 'resolved'
          return (
            <li key={a.advertiser.id}>
              <Link
                to={`/retailers/${a.advertiser.id}`}
                className={`flex w-full justify-between py-2 text-left hover:bg-slate-50 ${
                  resolved ? 'opacity-60' : ''
                }`}
              >
                <span>
                  <span className={`font-medium ${resolved ? 'line-through' : ''}`}>
                    {a.advertiser.name}
                  </span>
                  {status !== 'new' && (
                    <span className="ml-2"><WorkflowBadge status={status} /></span>
                  )}
                  <div className="text-xs text-slate-500">{a.diagnosis.rootCause?.detail ?? ''}</div>
                </span>
                <span className={`font-semibold ${a.health.dollarsAtRisk > 0 ? 'text-red-600' : 'text-slate-900'}`}>
                  {fmt(a.health.dollarsAtRisk)}
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

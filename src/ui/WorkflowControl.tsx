import type { WorkflowStatus } from '../app/workflow'

const ORDER: WorkflowStatus[] = ['new', 'working', 'resolved']

const LABEL: Record<WorkflowStatus, string> = {
  new: 'New',
  working: 'Working',
  resolved: 'Resolved',
}

const BADGE: Record<WorkflowStatus, string> = {
  new: 'bg-slate-100 text-slate-700',
  working: 'bg-amber-100 text-amber-800',
  resolved: 'bg-emerald-100 text-emerald-800',
}

export function WorkflowBadge({ status }: { status: WorkflowStatus }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${BADGE[status]}`}>
      {LABEL[status]}
    </span>
  )
}

// Read-only indicator — the active stage is DERIVED from the Jira ticket, not clickable.
export function WorkflowStages({ status }: { status: WorkflowStatus }) {
  return (
    <div
      role="group"
      aria-label="Remediation status"
      className="inline-flex rounded-lg border border-slate-200 p-0.5"
    >
      {ORDER.map((s) => {
        const active = s === status
        return (
          <span
            key={s}
            data-testid={active ? 'active-stage' : undefined}
            aria-current={active ? 'step' : undefined}
            className={`rounded-md px-3 py-1 text-sm font-medium ${
              active ? 'bg-brand text-white' : 'text-slate-400'
            }`}
          >
            {LABEL[s]}
          </span>
        )
      })}
    </div>
  )
}

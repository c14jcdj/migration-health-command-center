import type { WorkflowStatus } from '../app/workflow'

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

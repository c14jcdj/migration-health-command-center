import { useWorkflow } from '../app/workflow'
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

export function WorkflowControl({ advertiserId }: { advertiserId: string }) {
  const { statusFor, setStatus } = useWorkflow()
  const current = statusFor(advertiserId)

  return (
    <div className="inline-flex rounded-lg border border-slate-200 p-0.5">
      {ORDER.map((s) => {
        const isActive = current === s
        return (
          <button
            key={s}
            type="button"
            aria-pressed={isActive}
            onClick={() => setStatus(advertiserId, s)}
            className={`cursor-pointer rounded-md px-3 py-1 text-sm font-medium ${
              isActive ? 'bg-brand text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {LABEL[s]}
          </button>
        )
      })}
    </div>
  )
}

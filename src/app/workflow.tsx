import { createContext, useContext, useState } from 'react'
import type { ReactNode } from 'react'

export type WorkflowStatus = 'new' | 'working' | 'resolved'

const STORAGE_KEY = 'mhcc-workflow'

interface WorkflowState {
  statuses: Record<string, WorkflowStatus>
  statusFor: (advertiserId: string) => WorkflowStatus
  setStatus: (advertiserId: string, status: WorkflowStatus) => void
}

const Ctx = createContext<WorkflowState | null>(null)

function load(): Record<string, WorkflowStatus> {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY) || '{}')
  } catch {
    return {}
  }
}

export function WorkflowProvider({ children }: { children: ReactNode }) {
  const [statuses, setStatuses] = useState<Record<string, WorkflowStatus>>(load)

  const setStatus = (advertiserId: string, status: WorkflowStatus) => {
    setStatuses((prev) => {
      const next = { ...prev, [advertiserId]: status }
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next))
      return next
    })
  }

  // Any account not yet touched is "new" — i.e. flagged but not picked up.
  const statusFor = (advertiserId: string): WorkflowStatus => statuses[advertiserId] ?? 'new'

  return <Ctx.Provider value={{ statuses, statusFor, setStatus }}>{children}</Ctx.Provider>
}

export function useWorkflow(): WorkflowState {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useWorkflow must be used within WorkflowProvider')
  return ctx
}

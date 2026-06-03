import { createContext, useContext, useState } from 'react'
import type { ReactNode } from 'react'

export type WorkflowStatus = 'new' | 'working' | 'resolved'

const STORAGE_KEY = 'mhcc-workflow'

interface Persisted {
  statuses: Record<string, WorkflowStatus>
  tickets: Record<string, string>
}

interface WorkflowState extends Persisted {
  statusFor: (advertiserId: string) => WorkflowStatus
  ticketFor: (advertiserId: string) => string | undefined
  setStatus: (advertiserId: string, status: WorkflowStatus) => void
  createTicket: (advertiserId: string) => void
}

const Ctx = createContext<WorkflowState | null>(null)

function load(): Persisted {
  try {
    const parsed = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || '{}')
    return { statuses: parsed.statuses ?? {}, tickets: parsed.tickets ?? {} }
  } catch {
    return { statuses: {}, tickets: {} }
  }
}

// Deterministic JIRA-style ticket id so the same account always maps to the same ref.
function makeTicketId(advertiserId: string): string {
  let h = 0
  for (let i = 0; i < advertiserId.length; i++) h = (h * 31 + advertiserId.charCodeAt(i)) % 9000
  return `MIG-${1000 + h}`
}

export function WorkflowProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Persisted>(load)

  const persist = (next: Persisted): Persisted => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    return next
  }

  const setStatus = (advertiserId: string, status: WorkflowStatus) => {
    setState((prev) => persist({ ...prev, statuses: { ...prev.statuses, [advertiserId]: status } }))
  }

  // Demo stand-in for a Jira integration: assign a ticket ref and move work into "Working".
  const createTicket = (advertiserId: string) => {
    setState((prev) => {
      const ticket = prev.tickets[advertiserId] ?? makeTicketId(advertiserId)
      return persist({
        statuses: { ...prev.statuses, [advertiserId]: 'working' },
        tickets: { ...prev.tickets, [advertiserId]: ticket },
      })
    })
  }

  // Any account not yet touched is "new" — i.e. flagged but not picked up.
  const statusFor = (advertiserId: string): WorkflowStatus => state.statuses[advertiserId] ?? 'new'
  const ticketFor = (advertiserId: string): string | undefined => state.tickets[advertiserId]

  return (
    <Ctx.Provider value={{ ...state, statusFor, ticketFor, setStatus, createTicket }}>
      {children}
    </Ctx.Provider>
  )
}

export function useWorkflow(): WorkflowState {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useWorkflow must be used within WorkflowProvider')
  return ctx
}

import { createContext, useContext, useState } from 'react'
import type { ReactNode } from 'react'

// Display stage used by the KPI strip + at-risk queue — DERIVED from a retailer's tickets.
export type WorkflowStatus = 'new' | 'working' | 'resolved'

export type JiraStatus = 'in_progress' | 'done'
export interface JiraTicket {
  id: string
  status: JiraStatus
}

// Bumped key: ignores any data persisted under the previous (single-ticket) schema.
const STORAGE_KEY = 'mhcc-jira-tickets-v2'

interface WorkflowState {
  tickets: Record<string, JiraTicket[]>
  statusFor: (advertiserId: string) => WorkflowStatus
  ticketsFor: (advertiserId: string) => JiraTicket[]
  createTicket: (advertiserId: string) => void
  resolveTicket: (advertiserId: string, ticketId: string) => void
}

const Ctx = createContext<WorkflowState | null>(null)

function load(): Record<string, JiraTicket[]> {
  try {
    const raw = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || '{}')
    // Defensive: keep only well-formed array entries so stale/old-shape data can't crash.
    const clean: Record<string, JiraTicket[]> = {}
    for (const [k, v] of Object.entries(raw)) {
      if (Array.isArray(v)) clean[k] = v as JiraTicket[]
    }
    return clean
  } catch {
    return {}
  }
}

// Deterministic base so each retailer's tickets number from a stable JIRA-style id.
function ticketBase(advertiserId: string): number {
  let h = 0
  for (let i = 0; i < advertiserId.length; i++) h = (h * 31 + advertiserId.charCodeAt(i)) % 9000
  return 1000 + h
}

// A retailer is "working" while any ticket is open, "resolved" once all are done, else "new".
function deriveStatus(list: JiraTicket[]): WorkflowStatus {
  if (!Array.isArray(list) || list.length === 0) return 'new'
  return list.some((t) => t.status === 'in_progress') ? 'working' : 'resolved'
}

export function WorkflowProvider({ children }: { children: ReactNode }) {
  const [tickets, setTickets] = useState<Record<string, JiraTicket[]>>(load)

  const persist = (next: Record<string, JiraTicket[]>) => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    return next
  }

  // Demo stand-in for a Jira integration: open a new ticket for this retailer.
  const createTicket = (advertiserId: string) => {
    setTickets((prev) => {
      const list = prev[advertiserId] ?? []
      const id = `MIG-${ticketBase(advertiserId) + list.length}`
      return persist({ ...prev, [advertiserId]: [...list, { id, status: 'in_progress' }] })
    })
  }

  const resolveTicket = (advertiserId: string, ticketId: string) => {
    setTickets((prev) => {
      const list = prev[advertiserId] ?? []
      return persist({
        ...prev,
        [advertiserId]: list.map((t) => (t.id === ticketId ? { ...t, status: 'done' } : t)),
      })
    })
  }

  const ticketsFor = (advertiserId: string): JiraTicket[] => {
    const v = tickets[advertiserId]
    return Array.isArray(v) ? v : []
  }
  const statusFor = (advertiserId: string): WorkflowStatus => deriveStatus(ticketsFor(advertiserId))

  return (
    <Ctx.Provider value={{ tickets, statusFor, ticketsFor, createTicket, resolveTicket }}>
      {children}
    </Ctx.Provider>
  )
}

export function useWorkflow(): WorkflowState {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useWorkflow must be used within WorkflowProvider')
  return ctx
}

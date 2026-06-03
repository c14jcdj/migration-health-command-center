import { createContext, useContext, useState } from 'react'
import type { ReactNode } from 'react'

// Display stage shown in the UI — DERIVED from the Jira ticket, never set directly.
export type WorkflowStatus = 'new' | 'working' | 'resolved'

// The Jira ticket is the source of truth.
export type JiraStatus = 'in_progress' | 'done'
export interface JiraTicket {
  id: string
  status: JiraStatus
}

const STORAGE_KEY = 'mhcc-workflow'

interface WorkflowState {
  tickets: Record<string, JiraTicket>
  statusFor: (advertiserId: string) => WorkflowStatus
  ticketFor: (advertiserId: string) => JiraTicket | undefined
  createTicket: (advertiserId: string) => void
  resolveTicket: (advertiserId: string) => void
}

const Ctx = createContext<WorkflowState | null>(null)

function load(): Record<string, JiraTicket> {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY) || '{}')
  } catch {
    return {}
  }
}

// Map the Jira ticket state onto the remediation stage shown in the UI.
function deriveStatus(ticket: JiraTicket | undefined): WorkflowStatus {
  if (!ticket) return 'new'
  return ticket.status === 'done' ? 'resolved' : 'working'
}

// Deterministic JIRA-style ticket id so the same account always maps to the same ref.
function makeTicketId(advertiserId: string): string {
  let h = 0
  for (let i = 0; i < advertiserId.length; i++) h = (h * 31 + advertiserId.charCodeAt(i)) % 9000
  return `MIG-${1000 + h}`
}

export function WorkflowProvider({ children }: { children: ReactNode }) {
  const [tickets, setTickets] = useState<Record<string, JiraTicket>>(load)

  const persist = (next: Record<string, JiraTicket>) => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    return next
  }

  // Demo stand-in for a Jira integration: open a ticket in "In Progress".
  const createTicket = (advertiserId: string) => {
    setTickets((prev) => {
      if (prev[advertiserId]) return prev
      return persist({ ...prev, [advertiserId]: { id: makeTicketId(advertiserId), status: 'in_progress' } })
    })
  }

  const resolveTicket = (advertiserId: string) => {
    setTickets((prev) => {
      const ticket = prev[advertiserId]
      if (!ticket) return prev
      return persist({ ...prev, [advertiserId]: { ...ticket, status: 'done' } })
    })
  }

  const ticketFor = (advertiserId: string): JiraTicket | undefined => tickets[advertiserId]
  const statusFor = (advertiserId: string): WorkflowStatus => deriveStatus(tickets[advertiserId])

  return (
    <Ctx.Provider value={{ tickets, statusFor, ticketFor, createTicket, resolveTicket }}>
      {children}
    </Ctx.Provider>
  )
}

export function useWorkflow(): WorkflowState {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useWorkflow must be used within WorkflowProvider')
  return ctx
}

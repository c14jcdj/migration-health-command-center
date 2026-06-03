import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { RetailerPage } from './RetailerPage'
import { DashboardProvider } from '../app/store'
import { WorkflowProvider } from '../app/workflow'

function renderAt(path: string) {
  render(
    <DashboardProvider seed={7} count={20}>
      <WorkflowProvider>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/retailers/:id" element={<RetailerPage />} />
          </Routes>
        </MemoryRouter>
      </WorkflowProvider>
    </DashboardProvider>,
  )
}

beforeEach(() => sessionStorage.clear())

describe('RetailerPage', () => {
  it('shows the account manager contact and key metrics for a retailer', () => {
    renderAt('/retailers/adv-1')
    // AM email is rendered as a mailto link
    const email = screen.getByText(/@rakuten\.com$/)
    expect(email).toBeInTheDocument()
    expect(email.closest('a')?.getAttribute('href')).toMatch(/^mailto:/)
    // key metric labels are present
    expect(screen.getByText(/Annual contract value/i)).toBeInTheDocument()
    expect(screen.getByText(/Revenue at risk/i)).toBeInTheDocument()
    expect(screen.getByText(/Account manager/i)).toBeInTheDocument()
  })

  it('handles an unknown retailer id gracefully', () => {
    renderAt('/retailers/does-not-exist')
    expect(screen.getByText(/not found/i)).toBeInTheDocument()
  })

  it('shows the remediation workflow control for a non-healthy retailer', () => {
    renderAt('/retailers/adv-1')
    expect(screen.getByText(/Remediation/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Working' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Resolved' })).toBeInTheDocument()
  })

  it('creates a Jira ticket, moves status to Working, and shows the ticket ref', () => {
    renderAt('/retailers/adv-1')
    fireEvent.click(screen.getByRole('button', { name: /create jira ticket/i }))
    // status control reflects "Working"
    expect(screen.getByRole('button', { name: 'Working' })).toHaveAttribute('aria-pressed', 'true')
    // a JIRA-style ticket reference is now shown as a link
    const ref = screen.getByText(/MIG-\d+/)
    expect(ref).toBeInTheDocument()
    expect(ref.closest('a')?.getAttribute('href')).toMatch(/\/browse\/MIG-\d+$/)
    // the button is gone once a ticket exists
    expect(screen.queryByRole('button', { name: /create jira ticket/i })).not.toBeInTheDocument()
  })
})

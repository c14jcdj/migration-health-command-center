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
    // migration metric shows an actual calendar date
    expect(screen.getByText(/Migrated/i)).toBeInTheDocument()
    expect(screen.getByText(/\b2026\b/)).toBeInTheDocument()
  })

  it('handles an unknown retailer id gracefully', () => {
    renderAt('/retailers/does-not-exist')
    expect(screen.getByText(/not found/i)).toBeInTheDocument()
  })

  it('starts a non-healthy retailer at the "New" stage with a create-ticket action', () => {
    renderAt('/retailers/adv-1')
    expect(screen.getByText(/Remediation/i)).toBeInTheDocument()
    expect(screen.getByTestId('active-stage')).toHaveTextContent('New')
    expect(screen.getByRole('button', { name: /create jira ticket/i })).toBeInTheDocument()
  })

  it('derives Working from an in-progress ticket and Resolved from a done ticket', () => {
    renderAt('/retailers/adv-1')

    // Create the ticket → stage derives to Working, ref link shown, create button gone
    fireEvent.click(screen.getByRole('button', { name: /create jira ticket/i }))
    expect(screen.getByTestId('active-stage')).toHaveTextContent('Working')
    const ref = screen.getByText(/MIG-\d+/)
    expect(ref.closest('a')?.getAttribute('href')).toMatch(/\/browse\/MIG-\d+$/)
    expect(screen.queryByRole('button', { name: /create jira ticket/i })).not.toBeInTheDocument()

    // Mark the ticket Done → stage derives to Resolved
    fireEvent.click(screen.getByRole('button', { name: /mark ticket done/i }))
    expect(screen.getByTestId('active-stage')).toHaveTextContent('Resolved')
    expect(screen.queryByRole('button', { name: /mark ticket done/i })).not.toBeInTheDocument()
  })
})

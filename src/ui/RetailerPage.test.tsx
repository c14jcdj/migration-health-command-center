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
    const email = screen.getByText(/@beaconpartners\.com$/)
    expect(email).toBeInTheDocument()
    expect(email.closest('a')?.getAttribute('href')).toMatch(/^mailto:/)
    // key metric labels are present
    expect(screen.getByText(/Annual contract value/i)).toBeInTheDocument()
    expect(screen.getByText(/Revenue at risk/i)).toBeInTheDocument()
    expect(screen.getByText(/Account manager/i)).toBeInTheDocument()
    // migration metric shows an actual calendar date
    expect(screen.getByText('Migrated')).toBeInTheDocument()
    expect(screen.getByText(/\b2026\b/)).toBeInTheDocument()
  })

  it('handles an unknown retailer id gracefully', () => {
    renderAt('/retailers/does-not-exist')
    expect(screen.getByText(/not found/i)).toBeInTheDocument()
  })

  it('shows a create-ticket action and an empty ticket list for a non-healthy retailer', () => {
    renderAt('/retailers/adv-1')
    expect(screen.getByText(/Remediation/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /create jira ticket/i })).toBeInTheDocument()
    expect(screen.getByText(/No Jira tickets yet/i)).toBeInTheDocument()
  })

  it('creates multiple Jira tickets and lets each be marked Done', () => {
    renderAt('/retailers/adv-1')
    const create = screen.getByRole('button', { name: /create jira ticket/i })

    fireEvent.click(create)
    fireEvent.click(create)
    // two ticket refs, both In Progress
    const refs = screen.getAllByText(/MIG-\d+/)
    expect(refs).toHaveLength(2)
    expect(refs[0].closest('a')?.getAttribute('href')).toMatch(/\/browse\/MIG-\d+$/)
    expect(screen.getAllByText('In Progress')).toHaveLength(2)

    // mark the first one Done → one Done, one In Progress
    fireEvent.click(screen.getAllByRole('button', { name: /mark done/i })[0])
    expect(screen.getByText('Done')).toBeInTheDocument()
    expect(screen.getAllByText('In Progress')).toHaveLength(1)
  })
})

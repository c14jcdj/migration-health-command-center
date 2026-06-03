import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { PortfolioBoard } from './PortfolioBoard'
import type { PortfolioFilter } from './PortfolioBoard'
import { DashboardProvider } from '../app/store'
import { WorkflowProvider } from '../app/workflow'

function renderBoard(count = 20, filter: PortfolioFilter = 'all') {
  render(
    <MemoryRouter>
      <DashboardProvider seed={7} count={count}>
        <WorkflowProvider>
          <PortfolioBoard filter={filter} />
        </WorkflowProvider>
      </DashboardProvider>
    </MemoryRouter>,
  )
}

beforeEach(() => sessionStorage.clear())

function tileScores() {
  return screen.getAllByTestId('account-tile').map((t) => Number(t.getAttribute('data-score')))
}

describe('PortfolioBoard', () => {
  it('renders one tile per account under a Retailers heading', () => {
    renderBoard(12)
    expect(screen.getByText(/retailers/i)).toBeInTheDocument()
    expect(screen.getAllByTestId('account-tile')).toHaveLength(12)
  })

  it('orders retailers unhealthy first by default', () => {
    renderBoard()
    const scores = tileScores()
    expect(scores).toEqual([...scores].sort((a, b) => a - b))
  })

  it('badges a retailer that is being worked on', () => {
    sessionStorage.setItem(
      'mhcc-jira-tickets-v2',
      JSON.stringify({ 'adv-1': [{ id: 'MIG-1', status: 'in_progress' }] }),
    )
    renderBoard(20)
    expect(screen.getByText('Working')).toBeInTheDocument()
  })

  it('filters retailers by the search box (by name)', () => {
    renderBoard()
    const all = screen.getAllByTestId('account-tile').length
    fireEvent.change(screen.getByLabelText(/search retailers/i), { target: { value: 'globex' } })
    const filtered = screen.getAllByTestId('account-tile')
    expect(filtered.length).toBeLessThan(all)
    filtered.forEach((t) => expect(t.textContent?.toLowerCase()).toContain('globex'))
  })

  it('shows only non-healthy accounts under the "attention" filter', () => {
    renderBoard(20, 'attention')
    const scores = tileScores()
    expect(scores.length).toBeGreaterThan(0)
    expect(scores.every((s) => s < 85)).toBe(true)
  })

  it('shows only healthy accounts under the "healthy" filter', () => {
    renderBoard(20, 'healthy')
    const scores = tileScores()
    expect(scores.length).toBeGreaterThan(0)
    expect(scores.every((s) => s >= 85)).toBe(true)
  })
})

import { describe, it, expect } from 'vitest'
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

function tileScores() {
  return screen.getAllByTestId('account-tile').map((t) => Number(t.getAttribute('data-score')))
}

describe('PortfolioBoard', () => {
  it('renders one tile per account under a Retailers heading', () => {
    renderBoard(12)
    expect(screen.getByText(/retailers/i)).toBeInTheDocument()
    expect(screen.getAllByTestId('account-tile')).toHaveLength(12)
  })

  it('sorts accounts by worst health first', () => {
    renderBoard()
    fireEvent.change(screen.getByLabelText(/sort accounts/i), { target: { value: 'worst' } })
    const scores = tileScores()
    expect(scores).toEqual([...scores].sort((a, b) => a - b))
  })

  it('sorts accounts by best health first', () => {
    renderBoard()
    fireEvent.change(screen.getByLabelText(/sort accounts/i), { target: { value: 'best' } })
    const scores = tileScores()
    expect(scores).toEqual([...scores].sort((a, b) => b - a))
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

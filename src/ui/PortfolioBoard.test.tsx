import { describe, it, expect } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { PortfolioBoard } from './PortfolioBoard'
import { DashboardProvider } from '../app/store'

function renderBoard(count = 20) {
  render(
    <MemoryRouter>
      <DashboardProvider seed={7} count={count}>
        <PortfolioBoard />
      </DashboardProvider>
    </MemoryRouter>,
  )
}

function tileScores() {
  return screen.getAllByTestId('account-tile').map((t) => Number(t.getAttribute('data-score')))
}

describe('PortfolioBoard', () => {
  it('renders a headline $-at-risk figure and one tile per account', () => {
    renderBoard(12)
    expect(screen.getByText(/at risk/i)).toBeInTheDocument()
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
})

import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AccountBoard } from './AccountBoard'
import { DashboardProvider } from '../app/store'

function renderBoard(filter: 'all' | 'attention' = 'all') {
  render(
    <DashboardProvider seed={7} count={20}>
      <MemoryRouter>
        <AccountBoard filter={filter} />
      </MemoryRouter>
    </DashboardProvider>,
  )
}

describe('AccountBoard', () => {
  it('renders an account tile per account', () => {
    renderBoard('all')
    expect(screen.getAllByTestId('account-tile')).toHaveLength(20)
  })

  it('orders tiles by ascending health score (worst first)', () => {
    renderBoard('all')
    const scores = screen.getAllByTestId('account-tile').map((el) => Number(el.getAttribute('data-score')))
    const sorted = [...scores].sort((a, b) => a - b)
    expect(scores).toEqual(sorted)
  })

  it('the attention filter hides healthy accounts', () => {
    renderBoard('attention')
    const tiles = screen.getAllByTestId('account-tile')
    expect(tiles.length).toBeGreaterThan(0)
    expect(tiles.length).toBeLessThan(20)
  })
})

import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AccountBoard } from './AccountBoard'
import { DashboardProvider } from '../app/store'
import { MockApiClient } from '../api/mockClient'

function renderBoard(filter: 'all' | 'attention' = 'all') {
  render(
    <DashboardProvider client={new MockApiClient({ seed: 7, count: 20, latencyMs: 0 })}>
      <MemoryRouter>
        <AccountBoard filter={filter} />
      </MemoryRouter>
    </DashboardProvider>,
  )
}

describe('AccountBoard', () => {
  it('renders an account tile per account', async () => {
    renderBoard('all')
    expect(await screen.findAllByTestId('account-tile')).toHaveLength(20)
  })

  it('orders tiles by ascending health score (worst first)', async () => {
    renderBoard('all')
    const scores = (await screen.findAllByTestId('account-tile')).map((el) => Number(el.getAttribute('data-score')))
    const sorted = [...scores].sort((a, b) => a - b)
    expect(scores).toEqual(sorted)
  })

  it('the attention filter hides healthy accounts', async () => {
    renderBoard('attention')
    const tiles = await screen.findAllByTestId('account-tile')
    expect(tiles.length).toBeGreaterThan(0)
    expect(tiles.length).toBeLessThan(20)
  })
})

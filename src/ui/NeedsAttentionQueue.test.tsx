import { describe, it, expect } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { NeedsAttentionQueue } from './NeedsAttentionQueue'
import { DashboardProvider, useDashboard } from '../app/store'
import { MockApiClient } from '../api/mockClient'

function Probe() {
  const { accounts } = useDashboard()
  return <span data-testid="expected">{accounts.filter((a) => a.health.status !== 'healthy').length}</span>
}

describe('NeedsAttentionQueue', () => {
  it('lists exactly the non-healthy accounts', async () => {
    render(
      <DashboardProvider client={new MockApiClient({ seed: 7, count: 20, latencyMs: 0 })}>
        <MemoryRouter>
          <NeedsAttentionQueue />
          <Probe />
        </MemoryRouter>
      </DashboardProvider>,
    )
    await waitFor(() => expect(Number(screen.getByTestId('expected').textContent)).toBeGreaterThan(0))
    const expected = Number(screen.getByTestId('expected').textContent)
    expect(screen.getByText('Needs attention')).toBeInTheDocument()
    expect(screen.getAllByRole('link')).toHaveLength(expected)
  })
})

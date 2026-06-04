import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { NeedsAttentionQueue } from './NeedsAttentionQueue'
import { DashboardProvider, useDashboard } from '../app/store'

function Probe() {
  const { accounts } = useDashboard()
  return <span data-testid="expected">{accounts.filter((a) => a.health.status !== 'healthy').length}</span>
}

describe('NeedsAttentionQueue', () => {
  it('lists exactly the non-healthy accounts', () => {
    render(
      <DashboardProvider seed={7} count={20}>
        <MemoryRouter>
          <NeedsAttentionQueue />
          <Probe />
        </MemoryRouter>
      </DashboardProvider>,
    )
    const expected = Number(screen.getByTestId('expected').textContent)
    expect(expected).toBeGreaterThan(0)
    expect(screen.getByText('Needs attention')).toBeInTheDocument()
    expect(screen.getAllByRole('link')).toHaveLength(expected)
  })
})

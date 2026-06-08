import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { AccountKpiStrip } from './AccountKpiStrip'
import { DashboardProvider } from '../app/store'
import { MockApiClient } from '../api/mockClient'

describe('AccountKpiStrip', () => {
  it('renders the five KPI cards', async () => {
    render(
      <DashboardProvider client={new MockApiClient({ seed: 7, count: 20, latencyMs: 0 })}>
        <AccountKpiStrip active="all" onSelect={() => {}} />
      </DashboardProvider>,
    )
    expect(await screen.findAllByTestId('kpi-card')).toHaveLength(6)
    expect(screen.getByText('Creator accounts')).toBeInTheDocument()
    expect(screen.getByText('Tokens expiring ≤7d')).toBeInTheDocument()
    expect(screen.getByText('Silent volume drops')).toBeInTheDocument()
  })

  it('calls onSelect with the card filter', async () => {
    const onSelect = vi.fn()
    render(
      <DashboardProvider client={new MockApiClient({ seed: 7, count: 20, latencyMs: 0 })}>
        <AccountKpiStrip active="all" onSelect={onSelect} />
      </DashboardProvider>,
    )
    await screen.findByRole('button', { name: /needs attention/i })
    fireEvent.click(screen.getByRole('button', { name: /needs attention/i }))
    expect(onSelect).toHaveBeenCalledWith('attention')
  })
})

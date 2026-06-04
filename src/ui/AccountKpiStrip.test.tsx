import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { AccountKpiStrip } from './AccountKpiStrip'
import { DashboardProvider } from '../app/store'

describe('AccountKpiStrip', () => {
  it('renders the five KPI cards', () => {
    render(
      <DashboardProvider seed={7} count={20}>
        <AccountKpiStrip active="all" onSelect={() => {}} />
      </DashboardProvider>,
    )
    expect(screen.getAllByTestId('kpi-card')).toHaveLength(6)
    expect(screen.getByText('Creator accounts')).toBeInTheDocument()
    expect(screen.getByText('Tokens expiring ≤7d')).toBeInTheDocument()
    expect(screen.getByText('Silent volume drops')).toBeInTheDocument()
  })

  it('calls onSelect with the card filter', () => {
    const onSelect = vi.fn()
    render(
      <DashboardProvider seed={7} count={20}>
        <AccountKpiStrip active="all" onSelect={onSelect} />
      </DashboardProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: /needs attention/i }))
    expect(onSelect).toHaveBeenCalledWith('attention')
  })
})

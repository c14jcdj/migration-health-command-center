import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { KpiStrip } from './KpiStrip'
import { DashboardProvider } from '../app/store'
import { WorkflowProvider } from '../app/workflow'
import type { PortfolioFilter } from './PortfolioBoard'

function renderStrip(opts: { count?: number; active?: PortfolioFilter; onSelect?: (f: PortfolioFilter) => void } = {}) {
  const { count = 20, active = 'all', onSelect = () => {} } = opts
  render(
    <DashboardProvider seed={7} count={count}>
      <WorkflowProvider>
        <KpiStrip active={active} onSelect={onSelect} />
      </WorkflowProvider>
    </DashboardProvider>,
  )
}

describe('KpiStrip', () => {
  it('renders the executive KPI cards including "Work in progress"', () => {
    renderStrip()
    expect(screen.getAllByTestId('kpi-card')).toHaveLength(5)
    expect(screen.getByText('Accounts migrating')).toBeInTheDocument()
    expect(screen.getByText('Healthy')).toBeInTheDocument()
    expect(screen.getByText('Needs attention')).toBeInTheDocument()
    expect(screen.getByText('Work in progress')).toBeInTheDocument()
    expect(screen.getByText('Total revenue at risk')).toBeInTheDocument()
  })

  it('shows the total account count', () => {
    renderStrip({ count: 20 })
    expect(screen.getByText('20')).toBeInTheDocument()
  })

  it('calls onSelect with the card filter when clicked', () => {
    const onSelect = vi.fn()
    renderStrip({ onSelect })
    fireEvent.click(screen.getByRole('button', { name: /needs attention/i }))
    expect(onSelect).toHaveBeenCalledWith('attention')
  })
})

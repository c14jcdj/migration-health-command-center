import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { KpiStrip } from './KpiStrip'
import { DashboardProvider } from '../app/store'

function renderStrip(count = 20) {
  render(
    <DashboardProvider seed={7} count={count}>
      <KpiStrip />
    </DashboardProvider>,
  )
}

describe('KpiStrip', () => {
  it('renders the four executive KPI cards', () => {
    renderStrip()
    expect(screen.getAllByTestId('kpi-card')).toHaveLength(4)
    expect(screen.getByText('Accounts migrating')).toBeInTheDocument()
    expect(screen.getByText('Healthy')).toBeInTheDocument()
    expect(screen.getByText('Needs attention')).toBeInTheDocument()
    expect(screen.getByText('Total revenue at risk')).toBeInTheDocument()
  })

  it('shows the total account count', () => {
    renderStrip(20)
    expect(screen.getByText('20')).toBeInTheDocument()
  })
})

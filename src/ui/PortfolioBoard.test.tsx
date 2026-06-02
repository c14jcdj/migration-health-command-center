import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { PortfolioBoard } from './PortfolioBoard'
import { DashboardProvider } from '../app/store'

describe('PortfolioBoard', () => {
  it('renders a headline $-at-risk figure and one tile per account', () => {
    render(
      <DashboardProvider seed={7} count={12}>
        <PortfolioBoard />
      </DashboardProvider>,
    )
    expect(screen.getByText(/at risk/i)).toBeInTheDocument()
    expect(screen.getAllByTestId('account-tile')).toHaveLength(12)
  })
})

import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { DashboardProvider, useDashboard } from './store'

function Probe() {
  const { accounts, channels } = useDashboard()
  return (
    <div>
      <span data-testid="accounts">{accounts.length}</span>
      <span data-testid="channels">{channels.length}</span>
    </div>
  )
}

describe('DashboardProvider', () => {
  it('exposes assessed accounts and channels', () => {
    render(
      <DashboardProvider seed={7} count={12}>
        <Probe />
      </DashboardProvider>,
    )
    expect(screen.getByTestId('accounts').textContent).toBe('12')
    expect(screen.getByTestId('channels').textContent).toBe('4')
  })
})

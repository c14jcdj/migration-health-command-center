import { describe, it, expect } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { DashboardProvider, useDashboard } from './store'
import { MockApiClient } from '../api/mockClient'
import { ApiError } from '../api/client'
import type { ApiClient } from '../api/client'

function Probe() {
  const { status, accounts, channels } = useDashboard()
  return (
    <div>
      <span data-testid="status">{status}</span>
      <span data-testid="accounts">{accounts.length}</span>
      <span data-testid="channels">{channels.length}</span>
    </div>
  )
}

describe('DashboardProvider', () => {
  it('starts loading, then exposes assessed accounts and channels', async () => {
    render(
      <DashboardProvider client={new MockApiClient({ seed: 7, count: 12, latencyMs: 0 })}>
        <Probe />
      </DashboardProvider>,
    )
    await waitFor(() => expect(screen.getByTestId('status').textContent).toBe('ready'))
    expect(screen.getByTestId('accounts').textContent).toBe('12')
    expect(screen.getByTestId('channels').textContent).toBe('4')
  })

  it('exposes an error status when the client fails', async () => {
    const failing: ApiClient = {
      listAccounts: () => Promise.reject(new ApiError(500, 'boom')),
      getAccount: () => Promise.reject(new ApiError(500, 'boom')),
    }
    render(
      <DashboardProvider client={failing}>
        <Probe />
      </DashboardProvider>,
    )
    await waitFor(() => expect(screen.getByTestId('status').textContent).toBe('error'))
  })
})

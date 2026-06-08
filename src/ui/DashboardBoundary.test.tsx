import { describe, it, expect } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import { DashboardProvider } from '../app/store'
import { DashboardBoundary } from './DashboardBoundary'
import { MockApiClient } from '../api/mockClient'
import { ApiError } from '../api/client'
import type { ApiClient } from '../api/client'
import type { AccountListResponse } from '../api/types'

describe('DashboardBoundary', () => {
  it('shows a loading state, then renders children when ready', async () => {
    render(
      <DashboardProvider client={new MockApiClient({ count: 4, latencyMs: 0 })}>
        <DashboardBoundary>
          <div data-testid="child">loaded</div>
        </DashboardBoundary>
      </DashboardProvider>,
    )
    await waitFor(() => expect(screen.getByTestId('child')).toBeInTheDocument())
  })

  it('shows an error state with a retry button when the client fails', async () => {
    const failing: ApiClient = {
      listAccounts: () => Promise.reject(new ApiError(500, 'boom')),
      getAccount: () => Promise.reject(new ApiError(500, 'boom')),
    }
    render(
      <DashboardProvider client={failing}>
        <DashboardBoundary>
          <div data-testid="child">loaded</div>
        </DashboardBoundary>
      </DashboardProvider>,
    )
    await waitFor(() => expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument())
    expect(screen.queryByTestId('child')).not.toBeInTheDocument()
  })

  it('recovers when Retry succeeds after an initial failure', async () => {
    let calls = 0
    const empty: AccountListResponse = { data: [], page: 1, pageSize: 0, total: 0 }
    const flaky: ApiClient = {
      listAccounts: () => {
        calls += 1
        return calls === 1
          ? Promise.reject(new ApiError(500, 'boom'))
          : Promise.resolve(empty)
      },
      getAccount: () => Promise.reject(new ApiError(500, 'boom')),
    }
    render(
      <DashboardProvider client={flaky}>
        <DashboardBoundary>
          <div data-testid="child">loaded</div>
        </DashboardBoundary>
      </DashboardProvider>,
    )
    await waitFor(() => expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument())
    fireEvent.click(screen.getByRole('button', { name: /retry/i }))
    await waitFor(() => expect(screen.getByTestId('child')).toBeInTheDocument())
  })
})

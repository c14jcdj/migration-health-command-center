import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { AccountPage } from './AccountPage'
import { DashboardProvider } from '../app/store'
import { MockApiClient } from '../api/mockClient'

function renderAt(path: string) {
  render(
    <DashboardProvider client={new MockApiClient({ seed: 7, count: 12, latencyMs: 0 })}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/accounts/:id" element={<AccountPage />} />
        </Routes>
      </MemoryRouter>
    </DashboardProvider>,
  )
}

describe('AccountPage', () => {
  it('renders all seven signal rows for a known account', async () => {
    renderAt('/accounts/acct-0')
    expect(await screen.findAllByTestId('signal-row')).toHaveLength(7)
  })

  it('shows a not-found message for an unknown account', async () => {
    renderAt('/accounts/nope')
    expect(await screen.findByText(/not found/i)).toBeInTheDocument()
  })
})

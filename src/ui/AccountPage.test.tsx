import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { AccountPage } from './AccountPage'
import { DashboardProvider } from '../app/store'

function renderAt(path: string) {
  render(
    <DashboardProvider seed={7} count={12}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/accounts/:id" element={<AccountPage />} />
        </Routes>
      </MemoryRouter>
    </DashboardProvider>,
  )
}

describe('AccountPage', () => {
  it('renders all seven signal rows for a known account', () => {
    renderAt('/accounts/acct-0')
    expect(screen.getAllByTestId('signal-row')).toHaveLength(7)
  })

  it('shows a not-found message for an unknown account', () => {
    renderAt('/accounts/nope')
    expect(screen.getByText(/not found/i)).toBeInTheDocument()
  })
})

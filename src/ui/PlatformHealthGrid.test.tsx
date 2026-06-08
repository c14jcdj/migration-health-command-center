import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { PlatformHealthGrid } from './PlatformHealthGrid'
import { PlatformPage } from './PlatformPage'
import { DashboardProvider } from '../app/store'
import { MockApiClient } from '../api/mockClient'

describe('PlatformHealthGrid', () => {
  it('renders a tile for each of the four channels', async () => {
    render(
      <DashboardProvider client={new MockApiClient({ seed: 7, count: 20, latencyMs: 0 })}>
        <MemoryRouter>
          <PlatformHealthGrid />
        </MemoryRouter>
      </DashboardProvider>,
    )
    expect(await screen.findAllByTestId('platform-tile')).toHaveLength(4)
    expect(screen.getByText('TIKTOK')).toBeInTheDocument()
  })

  it('PlatformPage shows a not-found message for an unknown channel', async () => {
    render(
      <DashboardProvider client={new MockApiClient({ seed: 7, count: 20, latencyMs: 0 })}>
        <MemoryRouter initialEntries={['/platforms/NOPE']}>
          <Routes>
            <Route path="/platforms/:channel" element={<PlatformPage />} />
          </Routes>
        </MemoryRouter>
      </DashboardProvider>,
    )
    expect(await screen.findByText(/not found/i)).toBeInTheDocument()
  })

  it('PlatformPage renders channel detail with a quota trend', async () => {
    render(
      <DashboardProvider client={new MockApiClient({ seed: 7, count: 20, latencyMs: 0 })}>
        <MemoryRouter initialEntries={['/platforms/TIKTOK']}>
          <Routes>
            <Route path="/platforms/:channel" element={<PlatformPage />} />
          </Routes>
        </MemoryRouter>
      </DashboardProvider>,
    )
    expect(await screen.findByRole('heading', { name: 'TIKTOK' })).toBeInTheDocument()
    expect(screen.getByText('Connection validity')).toBeInTheDocument()
    expect(screen.getByTestId('quota-trend')).toBeInTheDocument()
  })
})

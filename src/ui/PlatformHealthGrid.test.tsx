import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { PlatformHealthGrid } from './PlatformHealthGrid'
import { PlatformPage } from './PlatformPage'
import { DashboardProvider } from '../app/store'

describe('PlatformHealthGrid', () => {
  it('renders a tile for each of the four channels', () => {
    render(
      <DashboardProvider seed={7} count={20}>
        <MemoryRouter>
          <PlatformHealthGrid />
        </MemoryRouter>
      </DashboardProvider>,
    )
    expect(screen.getAllByTestId('platform-tile')).toHaveLength(4)
    expect(screen.getByText('TIKTOK')).toBeInTheDocument()
  })

  it('PlatformPage shows a not-found message for an unknown channel', () => {
    render(
      <DashboardProvider seed={7} count={20}>
        <MemoryRouter initialEntries={['/platforms/NOPE']}>
          <Routes>
            <Route path="/platforms/:channel" element={<PlatformPage />} />
          </Routes>
        </MemoryRouter>
      </DashboardProvider>,
    )
    expect(screen.getByText(/not found/i)).toBeInTheDocument()
  })

  it('PlatformPage renders channel detail with a quota trend', () => {
    render(
      <DashboardProvider seed={7} count={20}>
        <MemoryRouter initialEntries={['/platforms/TIKTOK']}>
          <Routes>
            <Route path="/platforms/:channel" element={<PlatformPage />} />
          </Routes>
        </MemoryRouter>
      </DashboardProvider>,
    )
    expect(screen.getByRole('heading', { name: 'TIKTOK' })).toBeInTheDocument()
    expect(screen.getByText('Connection validity')).toBeInTheDocument()
    expect(screen.getByTestId('quota-trend')).toBeInTheDocument()
  })
})

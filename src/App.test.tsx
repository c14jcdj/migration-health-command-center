import { describe, it, expect } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import App from './App'

describe('App', () => {
  it('shows the login screen first, then the accounts view after sign-in', () => {
    render(<App />)
    expect(screen.getByText(/Social Data Health Command Center/i)).toBeInTheDocument()
    // The login form prefills the demo email; fill the password and submit.
    fireEvent.change(screen.getByLabelText(/password/i), { target: { value: 'migration2026' } })
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }))
    // Assert on the nav tab (unique) — "Creator accounts" also appears as a KPI label
    // and the board heading, so a fuzzy text match would hit multiple elements.
    expect(screen.getByRole('link', { name: 'Platform Health' })).toBeInTheDocument()
  })
})

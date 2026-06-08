import { describe, it, expect } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import App from './App'

describe('App', () => {
  it('shows the login screen first, then the accounts view after sign-in', async () => {
    render(<App />)
    expect(screen.getByText(/Social Data Health Command Center/i)).toBeInTheDocument()
    // The login form prefills the demo email; fill the password and submit.
    fireEvent.change(screen.getByLabelText(/password/i), { target: { value: 'migration2026' } })
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }))
    // The accounts view now surfaces platform health inline: one tile per channel.
    expect(await screen.findAllByTestId('platform-tile')).toHaveLength(4)
  })
})

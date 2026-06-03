import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import App from './App'
import { DEMO_EMAIL, DEMO_PASSWORD } from './auth/auth'

beforeEach(() => {
  sessionStorage.clear()
  window.history.pushState({}, '', '/')
})

function signIn(email: string, password: string) {
  fireEvent.change(screen.getByLabelText(/email/i), { target: { value: email } })
  fireEvent.change(screen.getByLabelText(/password/i), { target: { value: password } })
  fireEvent.click(screen.getByRole('button', { name: /sign in/i }))
}

describe('App auth gate', () => {
  it('shows the login page and hides the dashboard when not authenticated', () => {
    render(<App />)
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument()
    expect(screen.queryByText(/total revenue at risk/i)).not.toBeInTheDocument()
  })

  it('rejects incorrect credentials', () => {
    render(<App />)
    signIn('nobody@example.com', 'nope')
    expect(screen.getByRole('alert')).toHaveTextContent(/incorrect/i)
    expect(screen.queryByText(/total revenue at risk/i)).not.toBeInTheDocument()
  })

  it('enters the dashboard with the demo credentials', () => {
    render(<App />)
    signIn(DEMO_EMAIL, DEMO_PASSWORD)
    expect(screen.getByText(/total revenue at risk/i)).toBeInTheDocument()
  })

  it('signs back out to the login page', () => {
    render(<App />)
    signIn(DEMO_EMAIL, DEMO_PASSWORD)
    fireEvent.click(screen.getByRole('button', { name: /sign out/i }))
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument()
  })

  it('navigates to a retailer page when a portfolio card is clicked', () => {
    render(<App />)
    signIn(DEMO_EMAIL, DEMO_PASSWORD)
    fireEvent.click(screen.getAllByTestId('account-tile')[0])
    expect(screen.getByText(/Account manager/i)).toBeInTheDocument()
    expect(screen.getByText(/← Back to portfolio/)).toBeInTheDocument()
  })

  it('filters the portfolio when a KPI card is clicked', () => {
    render(<App />)
    signIn(DEMO_EMAIL, DEMO_PASSWORD)
    const allCount = screen.getAllByTestId('account-tile').length
    fireEvent.click(screen.getByRole('button', { name: /needs attention/i }))
    const filtered = screen.getAllByTestId('account-tile')
    expect(filtered.length).toBeLessThan(allCount)
    expect(filtered.every((t) => Number(t.getAttribute('data-score')) < 85)).toBe(true)
  })

  it('drives remediation from the Jira ticket: New → Working → Resolved', () => {
    render(<App />)
    signIn(DEMO_EMAIL, DEMO_PASSWORD)
    // narrow to non-healthy, open the first at-risk retailer
    fireEvent.click(screen.getByRole('button', { name: /needs attention/i }))
    fireEvent.click(screen.getAllByTestId('account-tile')[0])
    // starts New (no ticket)
    expect(screen.getByTestId('active-stage')).toHaveTextContent('New')
    // create ticket → Working
    fireEvent.click(screen.getByRole('button', { name: /create jira ticket/i }))
    expect(screen.getByTestId('active-stage')).toHaveTextContent('Working')
    // mark done → Resolved
    fireEvent.click(screen.getByRole('button', { name: /mark ticket done/i }))
    expect(screen.getByTestId('active-stage')).toHaveTextContent('Resolved')
  })
})

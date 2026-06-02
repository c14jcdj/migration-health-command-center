import { useState } from 'react'
import type { FormEvent } from 'react'
import { useAuth } from '../auth/useAuth'

export function LoginPage() {
  const { login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(false)

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!login(email, password)) setError(true)
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-brand-darker p-4">
      <form onSubmit={onSubmit} className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded bg-brand text-sm font-bold text-white">
            R
          </span>
          <span className="text-sm font-semibold text-slate-700">Rakuten Advertising</span>
        </div>
        <h1 className="text-lg font-bold text-slate-900">Migration Health Command Center</h1>
        <p className="mb-5 text-xs text-slate-500">Internal tool · sign in to continue</p>

        <label htmlFor="email" className="mb-1 block text-sm font-medium text-slate-700">
          Email
        </label>
        <input
          id="email"
          type="email"
          autoComplete="username"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value)
            setError(false)
          }}
          className="mb-3 w-full rounded border border-slate-300 px-3 py-2 text-sm"
        />

        <label htmlFor="password" className="mb-1 block text-sm font-medium text-slate-700">
          Password
        </label>
        <input
          id="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value)
            setError(false)
          }}
          className="mb-3 w-full rounded border border-slate-300 px-3 py-2 text-sm"
        />

        {error && (
          <p role="alert" className="mb-3 text-sm text-red-600">
            Incorrect email or password.
          </p>
        )}

        <button
          type="submit"
          className="w-full rounded bg-brand px-3 py-2 text-sm font-medium text-white hover:bg-brand-dark"
        >
          Sign in
        </button>
      </form>
    </div>
  )
}

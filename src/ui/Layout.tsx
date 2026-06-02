import { useState } from 'react'
import { Link, Outlet } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { MethodologyModal } from './MethodologyModal'

export function Layout() {
  const { logout } = useAuth()
  const [methodologyOpen, setMethodologyOpen] = useState(false)
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="h-1 bg-brand" />
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
        <Link to="/" className="flex items-center gap-3">
          <span className="flex h-8 w-8 items-center justify-center rounded bg-brand text-sm font-bold text-white">
            R
          </span>
          <span>
            <span className="block text-base font-bold text-slate-900">Migration Health Command Center</span>
            <span className="block text-xs text-slate-500">Rakuten Advertising × impact.com migration · synthetic demo data</span>
          </span>
        </Link>
        <div className="flex gap-2">
          <button
            onClick={() => setMethodologyOpen(true)}
            className="rounded border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            How it works
          </button>
          <button
            onClick={logout}
            className="rounded border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Sign out
          </button>
        </div>
      </header>
      <MethodologyModal open={methodologyOpen} onClose={() => setMethodologyOpen(false)} />
      <Outlet />
    </div>
  )
}

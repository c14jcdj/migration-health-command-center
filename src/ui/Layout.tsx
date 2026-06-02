import { useState } from 'react'
import { Link, Outlet } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { MethodologyModal } from './MethodologyModal'

export function Layout() {
  const { logout } = useAuth()
  const [methodologyOpen, setMethodologyOpen] = useState(false)
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="flex items-start justify-between bg-slate-900 p-4 text-white">
        <Link to="/" className="block">
          <h1 className="text-lg font-bold">Migration Health Command Center</h1>
          <p className="text-xs text-slate-300">Rakuten × impact.com migration · synthetic demo data</p>
        </Link>
        <div className="flex gap-2">
          <button
            onClick={() => setMethodologyOpen(true)}
            className="rounded border border-slate-600 px-3 py-1 text-sm font-medium text-slate-100 hover:bg-slate-800"
          >
            How it works
          </button>
          <button
            onClick={logout}
            className="rounded border border-slate-600 px-3 py-1 text-sm font-medium text-slate-100 hover:bg-slate-800"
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

import { useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { MethodologyModal } from './MethodologyModal'

const tabClass = ({ isActive }: { isActive: boolean }) =>
  `rounded px-3 py-1.5 text-sm font-medium ${isActive ? 'bg-brand text-white' : 'text-slate-700 hover:bg-slate-100'}`

export function Layout() {
  const { logout } = useAuth()
  const [methodologyOpen, setMethodologyOpen] = useState(false)
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="h-1 bg-brand" />
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
        <Link to="/" className="flex items-center gap-3">
          <img src="/rakuten-advertising-logo.svg" alt="Rakuten Advertising" className="h-6 w-auto" />
          <span className="hidden border-l border-slate-300 pl-3 sm:block">
            <span className="block text-sm font-bold text-slate-900">Social Data Health Command Center</span>
            <span className="block text-xs text-slate-500">Social data pipeline · synthetic demo data</span>
          </span>
        </Link>
        <nav className="flex items-center gap-1">
          <NavLink to="/" end className={tabClass}>Creator Accounts</NavLink>
          <NavLink to="/platforms" className={tabClass}>Platform Health</NavLink>
        </nav>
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
      <main className="mx-auto max-w-7xl">
        <Outlet />
      </main>
      <MethodologyModal open={methodologyOpen} onClose={() => setMethodologyOpen(false)} />
    </div>
  )
}

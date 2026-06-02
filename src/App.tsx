import { useState } from 'react'
import { DashboardProvider, useDashboard } from './app/store'
import { AuthProvider, useAuth } from './auth/useAuth'
import { LoginPage } from './ui/LoginPage'
import { PortfolioBoard } from './ui/PortfolioBoard'
import { AtRiskQueue } from './ui/AtRiskQueue'
import { AccountDrilldown } from './ui/AccountDrilldown'
import { MethodologyModal } from './ui/MethodologyModal'

function Dashboard() {
  const { assessments, selectedId } = useDashboard()
  const { logout } = useAuth()
  const selected = assessments.find((a) => a.advertiser.id === selectedId) ?? null
  const [methodologyOpen, setMethodologyOpen] = useState(false)
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="flex items-start justify-between bg-slate-900 p-4 text-white">
        <div>
          <h1 className="text-lg font-bold">Migration Health Command Center</h1>
          <p className="text-xs text-slate-300">Rakuten × impact.com migration · synthetic demo data</p>
        </div>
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
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <PortfolioBoard />
          {selected && <AccountDrilldown assessment={selected} />}
        </div>
        <aside className="border-l border-slate-200 bg-white">
          <AtRiskQueue />
        </aside>
      </div>
    </div>
  )
}

function Gate() {
  const { isAuthenticated } = useAuth()
  if (!isAuthenticated) return <LoginPage />
  return (
    <DashboardProvider seed={7} count={48}>
      <Dashboard />
    </DashboardProvider>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <Gate />
    </AuthProvider>
  )
}

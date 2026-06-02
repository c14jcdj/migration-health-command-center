import { DashboardProvider, useDashboard } from './app/store'
import { DemoControls } from './ui/DemoControls'
import { PortfolioBoard } from './ui/PortfolioBoard'
import { AtRiskQueue } from './ui/AtRiskQueue'
import { AccountDrilldown } from './ui/AccountDrilldown'

function Dashboard() {
  const { assessments, selectedId } = useDashboard()
  const selected = assessments.find((a) => a.advertiser.id === selectedId) ?? null
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-slate-900 p-4 text-white">
        <h1 className="text-lg font-bold">Migration Health Command Center</h1>
        <p className="text-xs text-slate-300">Rakuten × impact.com migration · synthetic demo data</p>
      </header>
      <DemoControls />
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

export default function App() {
  return (
    <DashboardProvider seed={7} count={48}>
      <Dashboard />
    </DashboardProvider>
  )
}

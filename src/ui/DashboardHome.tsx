import { KpiStrip } from './KpiStrip'
import { PortfolioBoard } from './PortfolioBoard'
import { AtRiskQueue } from './AtRiskQueue'

export function DashboardHome() {
  return (
    <>
      <KpiStrip />
      <div className="grid gap-4 lg:grid-cols-3">
      <div className="lg:col-span-2">
        <PortfolioBoard />
      </div>
        <aside className="border-l border-slate-200 bg-white">
          <AtRiskQueue />
        </aside>
      </div>
    </>
  )
}

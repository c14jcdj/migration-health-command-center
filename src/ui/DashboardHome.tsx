import { useState } from 'react'
import { KpiStrip } from './KpiStrip'
import { PortfolioBoard } from './PortfolioBoard'
import type { PortfolioFilter } from './PortfolioBoard'
import { AtRiskQueue } from './AtRiskQueue'

export function DashboardHome() {
  const [filter, setFilter] = useState<PortfolioFilter>('all')

  return (
    <>
      <KpiStrip
        active={filter}
        onSelect={(f) => setFilter((cur) => (cur === f ? 'all' : f))}
      />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <PortfolioBoard filter={filter} />
        </div>
        <aside className="border-l border-slate-200 bg-white">
          <AtRiskQueue />
        </aside>
      </div>
    </>
  )
}

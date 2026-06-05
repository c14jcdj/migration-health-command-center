import { useState } from 'react'
import { AccountKpiStrip } from './AccountKpiStrip'
import { AccountBoard } from './AccountBoard'
import type { AccountFilter } from './AccountBoard'
import { NeedsAttentionQueue } from './NeedsAttentionQueue'
import { PlatformHealthGrid } from './PlatformHealthGrid'

export function AccountsView() {
  const [filter, setFilter] = useState<AccountFilter>('all')
  return (
    <>
      <PlatformHealthGrid />
      <AccountKpiStrip active={filter} onSelect={(f) => setFilter((cur) => (cur === f ? 'all' : f))} />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <AccountBoard filter={filter} />
        </div>
        <aside className="border-l border-slate-200 bg-white">
          <NeedsAttentionQueue />
        </aside>
      </div>
    </>
  )
}

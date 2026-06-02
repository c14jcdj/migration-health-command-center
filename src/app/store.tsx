import { createContext, useContext, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { AccountAssessment } from '../domain/types'
import { TIMELINE_DAYS } from '../domain/types'
import { generatePortfolio } from '../sim/generator'
import type { SimulatedAccount } from '../sim/generator'
import { assessPortfolio } from './pipeline'

// Show the portfolio fully migrated (all post-cutover data present) so the at-risk
// accounts and dollar figures are visible immediately on load.
const VIEW_DAY = TIMELINE_DAYS - 1

interface DashboardState {
  currentDay: number
  assessments: AccountAssessment[]
  selectedId: string | null
  select: (id: string | null) => void
}

const Ctx = createContext<DashboardState | null>(null)

export function DashboardProvider({
  children, seed = 7, count = 40,
}: { children: ReactNode; seed?: number; count?: number }) {
  const sim = useMemo<SimulatedAccount[]>(() => generatePortfolio(count, seed), [count, seed])
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const assessments = useMemo(() => assessPortfolio(sim, VIEW_DAY), [sim])

  const value: DashboardState = {
    currentDay: VIEW_DAY,
    assessments,
    selectedId,
    select: setSelectedId,
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useDashboard(): DashboardState {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useDashboard must be used within DashboardProvider')
  return ctx
}

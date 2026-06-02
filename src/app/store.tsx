import { createContext, useContext, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { AccountAssessment } from '../domain/types'
import { TIMELINE_DAYS, DEFAULT_GO_LIVE_DAY } from '../domain/types'
import { generatePortfolio } from '../sim/generator'
import type { SimulatedAccount } from '../sim/generator'
import { assessPortfolio } from './pipeline'

interface DashboardState {
  currentDay: number
  assessments: AccountAssessment[]
  selectedId: string | null
  advanceDay: () => void
  reset: () => void
  select: (id: string | null) => void
}

const Ctx = createContext<DashboardState | null>(null)

export function DashboardProvider({
  children, seed = 7, count = 40,
}: { children: ReactNode; seed?: number; count?: number }) {
  const sim = useMemo<SimulatedAccount[]>(() => generatePortfolio(count, seed), [count, seed])
  const [currentDay, setCurrentDay] = useState(DEFAULT_GO_LIVE_DAY)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const assessments = useMemo(() => assessPortfolio(sim, currentDay), [sim, currentDay])

  const value: DashboardState = {
    currentDay,
    assessments,
    selectedId,
    advanceDay: () => setCurrentDay((d) => Math.min(TIMELINE_DAYS - 1, d + 1)),
    reset: () => setCurrentDay(DEFAULT_GO_LIVE_DAY),
    select: setSelectedId,
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useDashboard(): DashboardState {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useDashboard must be used within DashboardProvider')
  return ctx
}

import { createContext, useContext, useMemo } from 'react'
import type { ReactNode } from 'react'
import type { AccountAssessment, ChannelAssessment } from '../domain/types'
import { generatePortfolio } from '../sim/generator'
import type { AccountBundle } from '../domain/types'
import { assessPortfolio, assessAllChannels } from './pipeline'

interface DashboardState {
  accounts: AccountAssessment[]
  channels: ChannelAssessment[]
}

const Ctx = createContext<DashboardState | null>(null)

export function DashboardProvider({
  children, seed = 7, count = 40,
}: { children: ReactNode; seed?: number; count?: number }) {
  const sim = useMemo<AccountBundle[]>(() => generatePortfolio(count, seed), [count, seed])
  const accounts = useMemo(() => assessPortfolio(sim), [sim])
  const channels = useMemo(() => assessAllChannels(sim, accounts), [sim, accounts])
  return <Ctx.Provider value={{ accounts, channels }}>{children}</Ctx.Provider>
}

export function useDashboard(): DashboardState {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useDashboard must be used within DashboardProvider')
  return ctx
}

export function useAccount(id: string | undefined): AccountAssessment | undefined {
  const { accounts } = useDashboard()
  return accounts.find((a) => a.account.id === id)
}

export function useChannel(channel: string | undefined): ChannelAssessment | undefined {
  const { channels } = useDashboard()
  return channels.find((c) => c.channel === channel)
}

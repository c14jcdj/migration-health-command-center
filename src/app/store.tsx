import { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react'
import type { ReactNode } from 'react'
import type { AccountAssessment, ChannelAssessment } from '../domain/types'
import type { RawAccountBundle } from '../api/types'
import { normalizeBundle } from '../adapters/normalize'
import { assessPortfolio, assessAllChannels } from './pipeline'
import { apiClient as defaultClient } from '../api'
import type { ApiClient } from '../api'

export type LoadStatus = 'loading' | 'ready' | 'error'

interface DashboardState {
  status: LoadStatus
  accounts: AccountAssessment[]
  channels: ChannelAssessment[]
  error: Error | null
  refetch: () => void
}

const Ctx = createContext<DashboardState | null>(null)

export function DashboardProvider({
  children, client = defaultClient,
}: { children: ReactNode; client?: ApiClient }) {
  const [raw, setRaw] = useState<RawAccountBundle[] | null>(null)
  const [status, setStatus] = useState<LoadStatus>('loading')
  const [error, setError] = useState<Error | null>(null)
  const [nonce, setNonce] = useState(0)

  const refetch = useCallback(() => {
    setStatus('loading')
    setError(null)
    setNonce((n) => n + 1)
  }, [])

  useEffect(() => {
    let cancelled = false
    client
      .listAccounts()
      .then((res) => {
        if (cancelled) return
        setRaw(res.data)
        setStatus('ready')
      })
      .catch((e: unknown) => {
        if (cancelled) return
        setError(e instanceof Error ? e : new Error(String(e)))
        setStatus('error')
      })
    return () => { cancelled = true }
  }, [client, nonce])

  const bundles = useMemo(() => (raw ? raw.map(normalizeBundle) : []), [raw])
  const accounts = useMemo(() => assessPortfolio(bundles), [bundles])
  const channels = useMemo(() => assessAllChannels(bundles, accounts), [bundles, accounts])

  return (
    <Ctx.Provider value={{ status, accounts, channels, error, refetch }}>
      {children}
    </Ctx.Provider>
  )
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

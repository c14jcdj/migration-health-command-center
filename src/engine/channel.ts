import type {
  Channel, Connection, QuotaUsage, AccountAssessment, ChannelAssessment, Signal, Diagnosis,
} from '../domain/types'
import { daysSince } from '../app/dates'
import { connectionHealthSignal, apiQuotaSignal, platformIssuesSignal } from './signals'
import { scoreFromSignals, rootCause } from './score'

export function assessChannel(
  channel: Channel,
  allConnections: Connection[],
  allQuota: QuotaUsage[],
  accounts: AccountAssessment[],
): ChannelAssessment {
  const conns = allConnections.filter((c) => c.channel === channel)
  const valid = conns.filter((c) => c.active && !c.invalid).length
  const validPct = conns.length ? valid / conns.length : 1

  const attempts = conns.reduce((s, c) => s + c.refreshAttempts, 0)
  const failures = conns.reduce((s, c) => s + c.refreshFailures, 0)
  const refreshFailureRate = attempts > 0 ? failures / attempts : 0

  const errored = conns.filter((c) => c.serviceErrorCode)
  const errorRate = conns.length ? errored.length / conns.length : 0
  const errorCodes: Record<string, number> = {}
  for (const c of errored) {
    const code = c.serviceErrorCode as string
    errorCodes[code] = (errorCodes[code] ?? 0) + 1
  }

  const chQuota = allQuota.filter((q) => q.channel === channel)
  // Aggregate to one point per day (max usage across accounts on the channel), oldest→newest.
  const byDay = new Map<string, number>()
  for (const q of chQuota) {
    const usedPct = q.limit > 0 ? q.used / q.limit : 0
    byDay.set(q.day, Math.max(byDay.get(q.day) ?? 0, usedPct))
  }
  const quotaSeries = [...byDay.entries()]
    .sort((a, b) => daysSince(b[0]) - daysSince(a[0]))
    .map(([day, usedPct]) => ({ day, usedPct }))
  const quotaUsedPct = quotaSeries.length ? quotaSeries[quotaSeries.length - 1].usedPct : 0

  const signals: Signal[] = [
    connectionHealthSignal(conns),
    apiQuotaSignal(chQuota),
    platformIssuesSignal(conns),
  ]
  const { score, status } = scoreFromSignals(signals)
  const diagnosis: Diagnosis = { signals, rootCause: rootCause(signals) }

  const onChannel = new Set(conns.map((c) => c.accountId))
  const accountIds = accounts
    .filter((a) => onChannel.has(a.account.id) && a.health.status !== 'healthy')
    .map((a) => a.account.id)

  return {
    channel,
    connectionCount: conns.length,
    validPct,
    refreshFailureRate,
    errorRate,
    quotaUsedPct,
    quotaSeries,
    errorCodes,
    diagnosis,
    health: { score, status },
    accountIds,
  }
}

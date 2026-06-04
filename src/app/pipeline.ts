import type { AccountAssessment, ChannelAssessment, AccountBundle } from '../domain/types'
import { CHANNELS } from '../domain/types'
import { assessAccount } from '../engine/score'
import { assessChannel } from '../engine/channel'
import { daysUntil, daysSince } from './dates'
import { volumeDrop } from '../engine/volume'

export function assessPortfolio(sim: AccountBundle[]): AccountAssessment[] {
  return sim.map(assessAccount)
}

export function assessAllChannels(
  sim: AccountBundle[], accounts: AccountAssessment[],
): ChannelAssessment[] {
  const conns = sim.flatMap((a) => a.connections)
  const quota = sim.flatMap((a) => a.quota)
  return CHANNELS.map((ch) => assessChannel(ch, conns, quota, accounts))
}

export function sortByHealth(xs: AccountAssessment[]): AccountAssessment[] {
  return [...xs].sort((a, b) => a.health.score - b.health.score)
}

export function hasExpiringToken(a: AccountAssessment): boolean {
  return a.connections.some((c) => {
    const d = daysUntil(c.tokenExpiresAt)
    return d >= 0 && d <= 7
  })
}

export function isStale(a: AccountAssessment): boolean {
  return a.connections.some((c) => daysSince(c.lastConnectionSyncedAt) >= 7)
}

export function hasVolumeDrop(a: AccountAssessment): boolean {
  return volumeDrop(a.posts).drop >= 0.4
}

// The most recent time we synced data for this account, across its connections
// (ISO date). Null when the account has no connections.
export function lastPulledAt(a: AccountAssessment): string | null {
  if (a.connections.length === 0) return null
  return a.connections.reduce(
    (best, c) => (daysSince(c.lastConnectionSyncedAt) < daysSince(best) ? c.lastConnectionSyncedAt : best),
    a.connections[0].lastConnectionSyncedAt,
  )
}

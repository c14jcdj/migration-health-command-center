import { describe, it, expect } from 'vitest'
import {
  connectionHealthSignal, dataFreshnessSignal, ingestionDegradationSignal,
  engagementAnomaliesSignal, apiQuotaSignal, platformIssuesSignal, dataQualitySignal,
  computeAccountSignals,
} from './signals'
import type { Connection, Post, DiscoveryCursor, QuotaUsage, CreatorAccount } from '../domain/types'
import { isoDaysAgo, isoDaysFromNow } from '../app/dates'

function conn(over: Partial<Connection> = {}): Connection {
  return {
    id: 'c1', accountId: 'a1', channel: 'TIKTOK', active: true, invalid: false,
    connected: true, tokenExpiresAt: isoDaysFromNow(45), lastConnectionSyncedAt: isoDaysAgo(0),
    serviceErrorCode: null, refreshFailures: 0, refreshAttempts: 10, ...over,
  }
}
function post(over: Partial<Post> = {}): Post {
  return {
    id: 'p1', accountId: 'a1', channel: 'TIKTOK', postDate: isoDaysAgo(1),
    ingestionCreatedAt: isoDaysAgo(1), analyticsUpdated: isoDaysAgo(1), impressions: 100,
    engagementRate: 0.04, hasMedia: true, expectsMedia: true, deleted: false, ...over,
  }
}
const account: CreatorAccount = {
  id: 'a1', handle: '@a', displayName: 'A', owner: 'X', ownerEmail: 'x@rakuten.com',
  connected: true, followers: 1000,
}

describe('connectionHealthSignal', () => {
  it('is ~0 for healthy connections', () => {
    expect(connectionHealthSignal([conn()]).severity).toBeLessThan(0.1)
  })
  it('flags an expired token', () => {
    const s = connectionHealthSignal([conn({ tokenExpiresAt: isoDaysAgo(2), invalid: true, active: false })])
    expect(s.severity).toBeGreaterThan(0.5)
    expect(s.detail).toMatch(/expired/i)
  })
  it('flags tokens expiring within 7 days', () => {
    const s = connectionHealthSignal([conn({ tokenExpiresAt: isoDaysFromNow(3) })])
    expect(s.severity).toBeGreaterThan(0)
  })
})

describe('dataFreshnessSignal', () => {
  it('flags a stale sync', () => {
    const s = dataFreshnessSignal([conn({ lastConnectionSyncedAt: isoDaysAgo(9) })], [post()], [])
    expect(s.severity).toBeGreaterThan(0.3)
    expect(s.detail).toMatch(/sync/i)
  })
})

describe('ingestionDegradationSignal', () => {
  it('flags connected-but-zero-posts as high severity', () => {
    const priorWeek = Array.from({ length: 6 }, (_, i) => post({ id: `o${i}`, ingestionCreatedAt: isoDaysAgo(8 + (i % 6)) }))
    const s = ingestionDegradationSignal([conn({ connected: true })], priorWeek, [])
    expect(s.severity).toBeGreaterThan(0.8)
    expect(s.detail).toMatch(/0 posts/i)
  })
  it('flags incomplete discovery cursors', () => {
    const cursor: DiscoveryCursor = { connectionId: 'c1', lastRun: isoDaysAgo(1), complete: false }
    const s = ingestionDegradationSignal([conn()], [post(), post({ id: 'p2', ingestionCreatedAt: isoDaysAgo(9) })], [cursor])
    expect(s.severity).toBeGreaterThanOrEqual(0.5)
  })
})

describe('engagementAnomaliesSignal', () => {
  it('flags recent zero-impression posts', () => {
    const s = engagementAnomaliesSignal([post({ impressions: 0, postDate: isoDaysAgo(1) })])
    expect(s.severity).toBeGreaterThan(0)
    expect(s.detail).toMatch(/0 impressions/i)
  })
})

describe('apiQuotaSignal', () => {
  it('flags quota exhaustion', () => {
    const q: QuotaUsage = { channel: 'TIKTOK', day: isoDaysAgo(0), used: 1000, limit: 1000 }
    const s = apiQuotaSignal([q])
    expect(s.severity).toBeGreaterThan(0.8)
    expect(s.detail).toMatch(/exhausted/i)
  })
})

describe('platformIssuesSignal', () => {
  it('flags connections returning service errors', () => {
    const s = platformIssuesSignal([conn({ serviceErrorCode: 'HTTP_503' })])
    expect(s.severity).toBeGreaterThan(0)
  })
})

describe('dataQualitySignal', () => {
  it('flags a null follower count', () => {
    const s = dataQualitySignal({ ...account, followers: null }, [post()])
    expect(s.severity).toBeGreaterThan(0)
    expect(s.detail).toMatch(/follower/i)
  })
})

describe('computeAccountSignals', () => {
  it('returns all seven signal kinds', () => {
    const signals = computeAccountSignals(account, [conn()], [post()], [], [])
    expect(signals.map((s) => s.kind).sort()).toEqual(
      ['apiQuota', 'connectionHealth', 'dataFreshness', 'dataQuality', 'engagementAnomalies', 'ingestionDegradation', 'platformIssues'].sort(),
    )
  })
})

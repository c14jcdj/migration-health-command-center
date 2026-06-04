import { describe, it, expect } from 'vitest'
import { assessChannel } from './channel'
import type { Connection, QuotaUsage, AccountAssessment } from '../domain/types'
import { isoDaysAgo, isoDaysFromNow } from '../app/dates'

function conn(over: Partial<Connection> = {}): Connection {
  return {
    id: 'c1', accountId: 'a1', channel: 'TIKTOK', active: true, invalid: false, connected: true,
    tokenExpiresAt: isoDaysFromNow(45), lastConnectionSyncedAt: isoDaysAgo(0), serviceErrorCode: null,
    refreshFailures: 0, refreshAttempts: 10, ...over,
  }
}

describe('assessChannel', () => {
  it('is healthy when all connections are valid', () => {
    const c = assessChannel('TIKTOK', [conn(), conn({ id: 'c2', accountId: 'a2' })], [], [])
    expect(c.validPct).toBe(1)
    expect(c.health.status).toBe('healthy')
    expect(c.connectionCount).toBe(2)
  })

  it('tallies error-code distribution and validity', () => {
    const conns = [
      conn({ id: 'c1', serviceErrorCode: 'HTTP_503', invalid: true, active: false }),
      conn({ id: 'c2', accountId: 'a2', serviceErrorCode: 'HTTP_503' }),
      conn({ id: 'c3', accountId: 'a3' }),
    ]
    const c = assessChannel('TIKTOK', conns, [], [])
    expect(c.errorCodes['HTTP_503']).toBe(2)
    expect(c.validPct).toBeCloseTo(2 / 3, 5)
    expect(c.health.score).toBeLessThan(85)
  })

  it('lists unhealthy accounts connected on the channel', () => {
    const conns = [conn({ id: 'c1', accountId: 'a1' }), conn({ id: 'c2', accountId: 'a2' })]
    const assessed = [
      { account: { id: 'a1' }, health: { status: 'critical' } },
      { account: { id: 'a2' }, health: { status: 'healthy' } },
    ] as unknown as AccountAssessment[]
    const c = assessChannel('TIKTOK', conns, [], assessed)
    expect(c.accountIds).toEqual(['a1'])
  })

  it('reports latest quota usage percentage', () => {
    const quota: QuotaUsage[] = [
      { channel: 'TIKTOK', day: isoDaysAgo(1), used: 500, limit: 1000 },
      { channel: 'TIKTOK', day: isoDaysAgo(0), used: 950, limit: 1000 },
    ]
    const c = assessChannel('TIKTOK', [conn()], quota, [])
    expect(c.quotaUsedPct).toBeCloseTo(0.95, 5)
  })
})

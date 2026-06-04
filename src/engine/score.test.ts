import { describe, it, expect } from 'vitest'
import { scoreFromSignals, statusFromScore, rootCause, assessAccount, WEIGHTS } from './score'
import type { Signal, AccountBundle } from '../domain/types'
import { isoDaysAgo, isoDaysFromNow } from '../app/dates'

describe('statusFromScore', () => {
  it('buckets scores into the four statuses', () => {
    expect(statusFromScore(90)).toBe('healthy')
    expect(statusFromScore(70)).toBe('watch')
    expect(statusFromScore(50)).toBe('at-risk')
    expect(statusFromScore(20)).toBe('critical')
  })
})

describe('scoreFromSignals', () => {
  it('is 100 when every signal is clean', () => {
    const signals: Signal[] = Object.keys(WEIGHTS).map((kind) => ({
      kind: kind as Signal['kind'], severity: 0, detail: '',
    }))
    expect(scoreFromSignals(signals).score).toBe(100)
  })
  it('subtracts weighted severity', () => {
    const signals: Signal[] = [{ kind: 'ingestionDegradation', severity: 1, detail: '' }]
    expect(scoreFromSignals(signals).score).toBe(100 - WEIGHTS.ingestionDegradation)
  })
})

describe('rootCause', () => {
  it('picks the highest-severity signal above the floor', () => {
    const signals: Signal[] = [
      { kind: 'dataQuality', severity: 0.2, detail: 'a' },
      { kind: 'connectionHealth', severity: 0.7, detail: 'b' },
    ]
    expect(rootCause(signals)?.kind).toBe('connectionHealth')
  })
  it('returns null when nothing is above the floor', () => {
    expect(rootCause([{ kind: 'dataQuality', severity: 0.05, detail: '' }])).toBeNull()
  })
})

describe('assessAccount', () => {
  it('produces a health score and diagnosis for a bundle', () => {
    const bundle: AccountBundle = {
      account: { id: 'a1', handle: '@a', displayName: 'A', owner: 'X', ownerEmail: 'x@rakuten.com', connected: true, followers: 1000 },
      connections: [{
        id: 'c1', accountId: 'a1', channel: 'TIKTOK', active: true, invalid: false, connected: true,
        tokenExpiresAt: isoDaysFromNow(45), lastConnectionSyncedAt: isoDaysAgo(0), serviceErrorCode: null,
        refreshFailures: 0, refreshAttempts: 10,
      }],
      posts: [],
      cursors: [],
      quota: [],
    }
    const a = assessAccount(bundle)
    expect(a.health.score).toBeGreaterThan(80)
    expect(a.diagnosis.signals).toHaveLength(7)
  })
})

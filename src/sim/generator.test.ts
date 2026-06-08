import { describe, it, expect } from 'vitest'
import { generateAccount, generatePortfolio, generateRawAccount, generateRawPortfolio } from './generator'
import { normalizeBundle } from '../adapters/normalize'
import { SCENARIOS } from './scenarios'
import { assessAccount } from '../engine/score'
import { daysUntil, daysSince } from '../app/dates'

describe('generateAccount', () => {
  it('is deterministic for a given index+seed', () => {
    const a = generateAccount(3, 'healthy', 1)
    const b = generateAccount(3, 'healthy', 1)
    expect(a).toEqual(b)
  })

  it('produces a healthy account with valid connections', () => {
    const a = generateAccount(0, 'healthy', 7)
    expect(a.connections.length).toBeGreaterThan(0)
    expect(a.connections.every((c) => c.active && !c.invalid)).toBe(true)
    expect(assessAccount(a).health.status).toBe('healthy')
  })

  it('token-expired scenario produces an expired token and unhealthy score', () => {
    const a = generateAccount(1, 'token-expired', 7)
    expect(a.connections.some((c) => daysUntil(c.tokenExpiresAt) < 0)).toBe(true)
    expect(assessAccount(a).health.status).not.toBe('healthy')
  })

  it('stale-sync scenario produces a sync older than 7 days', () => {
    const a = generateAccount(2, 'stale-sync', 7)
    expect(a.connections.some((c) => daysSince(c.lastConnectionSyncedAt) >= 7)).toBe(true)
  })

  it('missing-followers scenario nulls the follower count', () => {
    const a = generateAccount(3, 'missing-followers', 7)
    expect(a.account.followers).toBeNull()
  })

  it('gives each account an owner email derived from the owner name', () => {
    const a = generateAccount(0, 'healthy', 7)
    expect(a.account.ownerEmail).toMatch(/@rakuten\.com$/)
  })

  it('every failure scenario drives the account out of healthy', () => {
    for (let i = 1; i < SCENARIOS.length; i++) {
      const a = assessAccount(generateAccount(i, SCENARIOS[i], 7))
      expect(a.health.status, `${SCENARIOS[i]} should not be healthy`).not.toBe('healthy')
    }
  })
})

describe('generateRawAccount', () => {
  it('returns snake_case raw wire shapes', () => {
    const raw = generateRawAccount(0, 'healthy', 7)
    expect(raw.account).toHaveProperty('display_name')
    expect(raw.account).toHaveProperty('owner_email')
    expect(raw.connections[0]).toHaveProperty('token_expires_at')
    expect(raw.posts[0]).toHaveProperty('posted_at')
    expect(raw.cursors[0]).toHaveProperty('connection_id')
  })

  it('normalizes to exactly what generateAccount returns (parity)', () => {
    expect(normalizeBundle(generateRawAccount(3, 'healthy', 1)))
      .toEqual(generateAccount(3, 'healthy', 1))
  })
})

describe('generateRawPortfolio', () => {
  it('returns the requested count of raw bundles', () => {
    const port = generateRawPortfolio(5, 7)
    expect(port).toHaveLength(5)
    expect(port[0].account).toHaveProperty('owner_email')
  })
})

describe('generatePortfolio', () => {
  it('returns the requested count', () => {
    expect(generatePortfolio(12, 99)).toHaveLength(12)
  })

  it('keeps a healthy majority but surfaces several unhealthy accounts', () => {
    const port = generatePortfolio(40, 7)
    const assessed = port.map(assessAccount)
    const unhealthy = assessed.filter((a) => a.health.status !== 'healthy')
    expect(unhealthy.length).toBeGreaterThan(3)
    expect(unhealthy.length).toBeLessThan(port.length)
  })
})

import { describe, it, expect } from 'vitest'
import {
  normalizeConnection, normalizePost,
  normalizeAccount, normalizeCursor, normalizeQuota, normalizeBundle,
} from './normalize'
import type { RawAccountBundle } from '../api/types'

describe('normalize', () => {
  it('maps a raw connection payload to canonical fields', () => {
    const c = normalizeConnection({
      id: 'c1', account_id: 'a1', channel: 'TIKTOK', active: true, invalid: false,
      connected: true, token_expires_at: '2026-07-01', last_synced_at: '2026-06-01',
      service_error_code: null, refresh_failures: 0, refresh_attempts: 8,
    })
    expect(c.accountId).toBe('a1')
    expect(c.tokenExpiresAt).toBe('2026-07-01')
    expect(c.lastConnectionSyncedAt).toBe('2026-06-01')
    expect(c.refreshAttempts).toBe(8)
  })

  it('maps a raw post payload, preserving null analytics', () => {
    const p = normalizePost({
      id: 'p1', account_id: 'a1', channel: 'TIKTOK', posted_at: '2026-06-01',
      ingested_at: '2026-06-01', analytics_updated_at: null, impressions: 0,
      engagement_rate: 0.03, has_media: true, expects_media: true, deleted: false,
    })
    expect(p.postDate).toBe('2026-06-01')
    expect(p.analyticsUpdated).toBeNull()
    expect(p.impressions).toBe(0)
  })
})

describe('normalizeAccount', () => {
  it('maps snake_case to camelCase domain fields', () => {
    const result = normalizeAccount({
      id: 'acct-0', handle: '@x', display_name: 'X', owner: 'A. Rivera',
      owner_email: 'a.rivera@rakuten.com', connected: true, followers: null,
    })
    expect(result).toEqual({
      id: 'acct-0', handle: '@x', displayName: 'X', owner: 'A. Rivera',
      ownerEmail: 'a.rivera@rakuten.com', connected: true, followers: null,
    })
  })
})

describe('normalizeCursor', () => {
  it('maps connection_id and last_run', () => {
    expect(normalizeCursor({ connection_id: 'c1', last_run: '2026-06-01', complete: false }))
      .toEqual({ connectionId: 'c1', lastRun: '2026-06-01', complete: false })
  })
})

describe('normalizeQuota', () => {
  it('passes quota fields through', () => {
    expect(normalizeQuota({ channel: 'TIKTOK', day: '2026-06-01', used: 5, limit: 10 }))
      .toEqual({ channel: 'TIKTOK', day: '2026-06-01', used: 5, limit: 10 })
  })
})

describe('normalizeBundle', () => {
  it('normalizes every collection in the bundle', () => {
    const raw: RawAccountBundle = {
      account: {
        id: 'acct-0', handle: '@x', display_name: 'X', owner: 'A. Rivera',
        owner_email: 'a.rivera@rakuten.com', connected: true, followers: 10,
      },
      connections: [{
        id: 'acct-0-tiktok', account_id: 'acct-0', channel: 'TIKTOK', active: true,
        invalid: false, connected: true, token_expires_at: '2026-07-01',
        last_synced_at: '2026-06-07', service_error_code: null, refresh_failures: 0,
        refresh_attempts: 8,
      }],
      posts: [{
        id: 'acct-0-post-0', account_id: 'acct-0', channel: 'TIKTOK',
        posted_at: '2026-06-05', ingested_at: '2026-06-05', analytics_updated_at: '2026-06-06',
        impressions: 100, engagement_rate: 0.03, has_media: true, expects_media: true,
        deleted: false,
      }],
      cursors: [{ connection_id: 'acct-0-tiktok', last_run: '2026-06-07', complete: true }],
      quota: [{ channel: 'TIKTOK', day: '2026-06-07', used: 3000, limit: 10000 }],
    }
    const bundle = normalizeBundle(raw)
    expect(bundle.account.displayName).toBe('X')
    expect(bundle.connections[0].tokenExpiresAt).toBe('2026-07-01')
    expect(bundle.posts[0].postDate).toBe('2026-06-05')
    expect(bundle.cursors[0].connectionId).toBe('acct-0-tiktok')
    expect(bundle.quota[0].used).toBe(3000)
  })
})

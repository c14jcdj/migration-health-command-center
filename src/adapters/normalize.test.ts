import { describe, it, expect } from 'vitest'
import { normalizeConnection, normalizePost } from './normalize'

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

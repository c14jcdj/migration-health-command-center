import type { Connection, Post } from '../domain/types'
import type { RawConnection, RawPost } from '../api/types'

export function normalizeConnection(raw: RawConnection): Connection {
  return {
    id: raw.id,
    accountId: raw.account_id,
    channel: raw.channel,
    active: raw.active,
    invalid: raw.invalid,
    connected: raw.connected,
    tokenExpiresAt: raw.token_expires_at,
    lastConnectionSyncedAt: raw.last_synced_at,
    serviceErrorCode: raw.service_error_code,
    refreshFailures: raw.refresh_failures,
    refreshAttempts: raw.refresh_attempts,
  }
}

export function normalizePost(raw: RawPost): Post {
  return {
    id: raw.id,
    accountId: raw.account_id,
    channel: raw.channel,
    postDate: raw.posted_at,
    ingestionCreatedAt: raw.ingested_at,
    analyticsUpdated: raw.analytics_updated_at,
    impressions: raw.impressions,
    engagementRate: raw.engagement_rate,
    hasMedia: raw.has_media,
    expectsMedia: raw.expects_media,
    deleted: raw.deleted,
  }
}

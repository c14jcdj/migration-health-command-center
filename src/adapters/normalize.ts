import type { Channel, Connection, Post } from '../domain/types'

// Raw shapes approximate a platform API response (snake_case, loosely shaped).
// Production would have one normalizer per channel; the demo shares a shape.
export interface RawConnection {
  id: string
  account_id: string
  channel: Channel
  active: boolean
  invalid: boolean
  connected: boolean
  token_expires_at: string
  last_synced_at: string
  service_error_code: string | null
  refresh_failures: number
  refresh_attempts: number
}

export interface RawPost {
  id: string
  account_id: string
  channel: Channel
  posted_at: string
  ingested_at: string
  analytics_updated_at: string | null
  impressions: number
  engagement_rate: number
  has_media: boolean
  expects_media: boolean
  deleted: boolean
}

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

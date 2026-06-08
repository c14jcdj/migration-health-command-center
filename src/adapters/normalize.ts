import type {
  Connection, Post, CreatorAccount, DiscoveryCursor, QuotaUsage, AccountBundle,
} from '../domain/types'
import type {
  RawConnection, RawPost, RawAccount, RawCursor, RawQuota, RawAccountBundle,
} from '../api/types'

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

export function normalizeAccount(raw: RawAccount): CreatorAccount {
  return {
    id: raw.id,
    handle: raw.handle,
    displayName: raw.display_name,
    owner: raw.owner,
    ownerEmail: raw.owner_email,
    connected: raw.connected,
    followers: raw.followers,
  }
}

export function normalizeCursor(raw: RawCursor): DiscoveryCursor {
  return {
    connectionId: raw.connection_id,
    lastRun: raw.last_run,
    complete: raw.complete,
  }
}

export function normalizeQuota(raw: RawQuota): QuotaUsage {
  return {
    channel: raw.channel,
    day: raw.day,
    used: raw.used,
    limit: raw.limit,
  }
}

export function normalizeBundle(raw: RawAccountBundle): AccountBundle {
  return {
    account: normalizeAccount(raw.account),
    connections: raw.connections.map(normalizeConnection),
    posts: raw.posts.map(normalizePost),
    cursors: raw.cursors.map(normalizeCursor),
    quota: raw.quota.map(normalizeQuota),
  }
}

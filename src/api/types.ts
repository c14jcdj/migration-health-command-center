import type { Channel } from '../domain/types'

// Wire/DTO shapes — what the API returns over the network (snake_case, loosely
// shaped, approximating a platform API response). Single source of truth for
// raw shapes; both MockApiClient and HttpApiClient produce/consume these.

export interface RawAccount {
  id: string
  handle: string
  display_name: string
  owner: string
  owner_email: string
  connected: boolean
  followers: number | null
}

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

export interface RawCursor {
  connection_id: string
  last_run: string
  complete: boolean
}

export interface RawQuota {
  channel: Channel
  day: string
  used: number
  limit: number
}

export interface RawAccountBundle {
  account: RawAccount
  connections: RawConnection[]
  posts: RawPost[]
  cursors: RawCursor[]
  quota: RawQuota[]
}

export interface AccountListParams {
  page?: number
  pageSize?: number
}

export interface AccountListResponse {
  data: RawAccountBundle[]
  page: number
  pageSize: number
  total: number
}

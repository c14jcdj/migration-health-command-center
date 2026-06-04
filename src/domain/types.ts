export type Channel = 'INSTAGRAM' | 'TIKTOK' | 'FACEBOOK' | 'YOUTUBE'
export const CHANNELS: Channel[] = ['INSTAGRAM', 'TIKTOK', 'FACEBOOK', 'YOUTUBE']

export interface CreatorAccount {
  id: string
  handle: string // e.g. '@northwind'
  displayName: string
  owner: string // managing analyst
  ownerEmail: string
  connected: boolean
  followers: number | null // null => data-quality gap
}

export interface Connection {
  id: string
  accountId: string
  channel: Channel
  active: boolean
  invalid: boolean
  connected: boolean
  tokenExpiresAt: string // ISO YYYY-MM-DD
  lastConnectionSyncedAt: string // ISO
  serviceErrorCode: string | null // null => no platform error
  refreshFailures: number // recent token-refresh failures
  refreshAttempts: number // recent token-refresh attempts
}

export interface Post {
  id: string
  accountId: string
  channel: Channel
  postDate: string // ISO
  ingestionCreatedAt: string // ISO
  analyticsUpdated: string | null // ISO, null => analytics missing
  impressions: number
  engagementRate: number // 0..1
  hasMedia: boolean
  expectsMedia: boolean
  deleted: boolean // soft delete
}

export interface DiscoveryCursor {
  connectionId: string
  lastRun: string // ISO
  complete: boolean
}

export interface QuotaUsage {
  channel: Channel
  day: string // ISO
  used: number
  limit: number
}

export type SignalKind =
  | 'connectionHealth'
  | 'dataFreshness'
  | 'ingestionDegradation'
  | 'engagementAnomalies'
  | 'apiQuota'
  | 'platformIssues'
  | 'dataQuality'

export const SIGNAL_KINDS: SignalKind[] = [
  'connectionHealth',
  'dataFreshness',
  'ingestionDegradation',
  'engagementAnomalies',
  'apiQuota',
  'platformIssues',
  'dataQuality',
]

export const SIGNAL_LABEL: Record<SignalKind, string> = {
  connectionHealth: 'Connection Health',
  dataFreshness: 'Data Freshness',
  ingestionDegradation: 'Ingestion Degradation',
  engagementAnomalies: 'Engagement Anomalies',
  apiQuota: 'API Quota',
  platformIssues: 'Platform Issues',
  dataQuality: 'Data Quality',
}

export interface Signal {
  kind: SignalKind
  severity: number // 0 (fine) .. 1 (critical)
  detail: string
}

export interface Diagnosis {
  signals: Signal[]
  rootCause: Signal | null // highest-severity signal
}

export type HealthStatus = 'healthy' | 'watch' | 'at-risk' | 'critical'

export interface HealthScore {
  score: number // 0..100
  status: HealthStatus
}

// One account plus all the raw data the engine reads to assess it.
export interface AccountBundle {
  account: CreatorAccount
  connections: Connection[]
  posts: Post[]
  cursors: DiscoveryCursor[]
  quota: QuotaUsage[]
}

export interface AccountAssessment extends AccountBundle {
  diagnosis: Diagnosis
  health: HealthScore
}

export interface ChannelAssessment {
  channel: Channel
  connectionCount: number
  validPct: number // active && !invalid
  refreshFailureRate: number
  errorRate: number // connections with a serviceErrorCode
  quotaUsedPct: number // latest used/limit
  quotaSeries: { day: string; usedPct: number }[] // trailing per-day usage, oldest→newest
  errorCodes: Record<string, number> // serviceErrorCode -> count
  diagnosis: Diagnosis
  health: HealthScore
  accountIds: string[] // unhealthy accounts connected on this channel
}

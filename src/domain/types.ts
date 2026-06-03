export type Platform = 'rakuten' | 'impact'
export type MigrationStatus = 'not-started' | 'in-progress' | 'live'

export interface Advertiser {
  id: string
  name: string
  amOwner: string
  amEmail: string
  contractValue: number // annual $, used for $-at-risk
  migrationStatus: MigrationStatus
  goLiveDay: number // timeline day index when cutover happens (engine baseline split)
  goLiveDate: string // real-world cutover date (YYYY-MM-DD), staggered per retailer
}

export interface Partner {
  id: string
  name: string
  migrated: boolean
  revenueShare: number // 0..1 share of advertiser's pre-migration revenue
}

export interface AccountFacts {
  advertiserId: string
  partners: Partner[]
  commissionRatePre: number // commission as fraction of sales
  commissionRatePost: number
  catalogItemCountPre: number // 0 = feed missing
  catalogItemCountPost: number
  attributionWindowPreDays: number
  attributionWindowPostDays: number
}

export interface PerformancePoint {
  advertiserId: string
  day: number
  platform: Platform
  clicks: number
  orders: number
  sales: number // GMV
  commission: number
}

export type SignalKind =
  | 'revenue'
  | 'conversionRate'
  | 'traffic'
  | 'partnerParticipation'
  | 'trackingIntegrity'
  | 'financialParity'
  | 'catalogStatus'

export interface Signal {
  kind: SignalKind
  severity: number // 0 (fine) .. 1 (critical)
  detail: string
  isArtifact: boolean // true => explained by a measurement change, not real loss
}

export interface Diagnosis {
  signals: Signal[]
  rootCause: Signal | null // highest-severity non-artifact signal
}

export type HealthStatus = 'healthy' | 'watch' | 'at-risk' | 'critical'

export interface HealthScore {
  advertiserId: string
  score: number // 0..100, 100 = perfectly healthy
  status: HealthStatus
  dollarsAtRisk: number
}

export interface Recommendation {
  action: string
  talkingPoint: string
}

export interface AccountAssessment {
  advertiser: Advertiser
  facts: AccountFacts
  timeline: PerformancePoint[] // unified pre + post
  diagnosis: Diagnosis
  health: HealthScore
  recommendation: Recommendation | null
}

export const TIMELINE_DAYS = 56 // 28 pre-cutover + 28 post-cutover
export const DEFAULT_GO_LIVE_DAY = 28

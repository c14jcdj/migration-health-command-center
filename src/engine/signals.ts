import type {
  Connection, Post, DiscoveryCursor, QuotaUsage, CreatorAccount, Signal,
} from '../domain/types'
import { daysSince, daysUntil } from '../app/dates'
import { volumeDrop } from './volume'

const clamp01 = (x: number) => Math.max(0, Math.min(1, x))
const pct = (x: number) => Math.round(x * 100)

const FRESH_SYNC_DAYS = 2 // sync older than this starts to count
const STALE_SYNC_DAYS = 7 // fully stale

export function connectionHealthSignal(conns: Connection[]): Signal {
  if (conns.length === 0) return { kind: 'connectionHealth', severity: 0, detail: 'No connections' }
  const valid = conns.filter((c) => c.active && !c.invalid).length
  const validPct = valid / conns.length
  const expired = conns.filter((c) => daysUntil(c.tokenExpiresAt) < 0)
  const expiringSoon = conns.filter((c) => {
    const d = daysUntil(c.tokenExpiresAt)
    return d >= 0 && d <= 7
  })
  const attempts = conns.reduce((s, c) => s + c.refreshAttempts, 0)
  const failures = conns.reduce((s, c) => s + c.refreshFailures, 0)
  const refreshRate = attempts > 0 ? failures / attempts : 0
  const errored = conns.filter((c) => c.serviceErrorCode)
  const severity = clamp01(
    (1 - validPct) * 0.6 +
      (expired.length / conns.length) * 0.8 +
      (expiringSoon.length / conns.length) * 0.3 +
      refreshRate * 0.4 +
      (errored.length / conns.length) * 0.3,
  )
  let detail = 'Connections healthy'
  if (expired.length) detail = `${expired.length} token(s) expired`
  else if (errored.length) detail = `${errored.length} connection(s) returning ${errored[0].serviceErrorCode}`
  else if (validPct < 1) detail = `${pct(1 - validPct)}% of connections invalid/inactive`
  else if (expiringSoon.length) detail = `${expiringSoon.length} token(s) expiring within 7d`
  else if (refreshRate > 0) detail = `Token refresh failing ${pct(refreshRate)}% of attempts`
  return { kind: 'connectionHealth', severity, detail }
}

export function dataFreshnessSignal(
  conns: Connection[], posts: Post[], cursors: DiscoveryCursor[],
): Signal {
  const syncAges = conns.map((c) => daysSince(c.lastConnectionSyncedAt))
  const worstSync = syncAges.length ? Math.max(...syncAges) : 0
  const recent = posts.filter((p) => daysSince(p.postDate) <= 30 && !p.deleted)
  const ingestLag = recent.length
    ? recent.reduce((s, p) => s + (daysSince(p.postDate) - daysSince(p.ingestionCreatedAt)), 0) / recent.length
    : 0
  const withAnalytics = recent.filter((p) => p.analyticsUpdated)
  const analyticsLag = withAnalytics.length
    ? withAnalytics.reduce((s, p) => s + (daysSince(p.postDate) - daysSince(p.analyticsUpdated as string)), 0) / withAnalytics.length
    : 0
  const cursorAges = cursors.map((c) => daysSince(c.lastRun))
  const worstCursor = cursorAges.length ? Math.max(...cursorAges) : 0
  const severity = clamp01(
    clamp01((worstSync - FRESH_SYNC_DAYS) / (STALE_SYNC_DAYS - FRESH_SYNC_DAYS)) * 0.4 +
      clamp01(ingestLag / 3) * 0.25 +
      clamp01((worstCursor - 1) / 6) * 0.2 +
      clamp01(analyticsLag / 4) * 0.15,
  )
  let detail = 'Data fresh'
  if (worstSync >= STALE_SYNC_DAYS) detail = `No sync in ${worstSync}d`
  else if (ingestLag >= 2) detail = `Ingestion lag ${ingestLag.toFixed(1)}d behind post time`
  else if (worstCursor >= 3) detail = `Discovery cursor last ran ${worstCursor}d ago`
  else if (analyticsLag >= 3) detail = `Analytics ${analyticsLag.toFixed(1)}d behind`
  return { kind: 'dataFreshness', severity, detail }
}

export function ingestionDegradationSignal(
  conns: Connection[], posts: Post[], cursors: DiscoveryCursor[],
): Signal {
  const v = volumeDrop(posts)
  const connected = conns.some((c) => c.connected)
  const incomplete = cursors.filter((c) => !c.complete)
  let severity = v.severity
  let detail = v.drop > 0.1
    ? `Post volume down ${pct(v.drop)}% vs last week (${v.last7} vs ${v.prior7})`
    : 'Ingestion steady'
  if (connected && v.prior7 >= 3 && v.last7 === 0) {
    severity = Math.max(severity, 0.9)
    detail = `Connected but 0 posts ingested in 7d (was ${v.prior7})`
  }
  if (incomplete.length) {
    severity = Math.max(severity, 0.5)
    if (v.drop <= 0.1) detail = `${incomplete.length} discovery cursor(s) incomplete`
  }
  return { kind: 'ingestionDegradation', severity: clamp01(severity), detail }
}

export function engagementAnomaliesSignal(posts: Post[]): Signal {
  const recent = posts.filter((p) => daysSince(p.postDate) <= 7 && !p.deleted)
  const older = posts.filter((p) => {
    const d = daysSince(p.postDate)
    return d > 7 && d <= 21 && !p.deleted
  })
  const meanRecent = recent.length ? recent.reduce((s, p) => s + p.engagementRate, 0) / recent.length : 0
  const meanOlder = older.length ? older.reduce((s, p) => s + p.engagementRate, 0) / older.length : 0
  const engDrop = meanOlder > 0 ? clamp01(1 - meanRecent / meanOlder) : 0
  const zeroImp = recent.filter((p) => p.impressions === 0).length
  const nullAnalytics = recent.filter((p) => p.analyticsUpdated === null).length
  const severity = clamp01(
    clamp01(engDrop - 0.2) * 0.6 +
      (recent.length ? zeroImp / recent.length : 0) * 0.7 +
      (recent.length ? nullAnalytics / recent.length : 0) * 0.4,
  )
  let detail = 'Engagement nominal'
  if (zeroImp) detail = `${zeroImp} recent post(s) with 0 impressions`
  else if (nullAnalytics) detail = `${nullAnalytics} recent post(s) missing analytics`
  else if (engDrop > 0.2) detail = `Engagement down ${pct(engDrop)}% vs prior weeks`
  return { kind: 'engagementAnomalies', severity, detail }
}

export function apiQuotaSignal(quota: QuotaUsage[]): Signal {
  if (quota.length === 0) return { kind: 'apiQuota', severity: 0, detail: 'Quota nominal' }
  const latestByChannel = new Map<string, QuotaUsage>()
  for (const q of quota) {
    const cur = latestByChannel.get(q.channel)
    if (!cur || daysSince(q.day) < daysSince(cur.day)) latestByChannel.set(q.channel, q)
  }
  const usages = [...latestByChannel.values()].map((q) => (q.limit > 0 ? q.used / q.limit : 0))
  const worst = usages.length ? Math.max(...usages) : 0
  const severity = clamp01((worst - 0.7) / 0.3) // ramps from 70%..100%
  let detail = 'Quota nominal'
  if (worst >= 1) detail = `Quota exhausted (${pct(worst)}% of limit)`
  else if (worst >= 0.8) detail = `Quota at ${pct(worst)}% of limit`
  return { kind: 'apiQuota', severity, detail }
}

export function platformIssuesSignal(conns: Connection[]): Signal {
  if (conns.length === 0) return { kind: 'platformIssues', severity: 0, detail: 'No platform issues' }
  const errored = conns.filter((c) => c.serviceErrorCode)
  const severity = clamp01((errored.length / conns.length) * 0.7)
  const detail = errored.length
    ? `${[...new Set(errored.map((c) => c.channel))].join(', ')} returning errors`
    : 'No platform issues'
  return { kind: 'platformIssues', severity, detail }
}

export function dataQualitySignal(account: CreatorAccount, posts: Post[]): Signal {
  const recent = posts.filter((p) => daysSince(p.postDate) <= 30)
  const missingMedia = recent.filter((p) => p.expectsMedia && !p.hasMedia).length
  const deleted = recent.filter((p) => p.deleted).length
  const followersNull = account.followers === null
  const missingFrac = recent.length ? missingMedia / recent.length : 0
  const deletedFrac = recent.length ? deleted / recent.length : 0
  // A soft-delete surge is a real integrity problem; let a meaningful fraction
  // (~30% of recent records) drive this signal to full severity.
  const severity = clamp01(
    (followersNull ? 0.4 : 0) + missingFrac * 0.5 + clamp01(deletedFrac / 0.3),
  )
  let detail = 'Data complete'
  if (followersNull) detail = 'Follower count missing'
  else if (missingMedia) detail = `${missingMedia} post(s) missing expected media`
  else if (deleted) detail = `${deleted} recently soft-deleted record(s)`
  return { kind: 'dataQuality', severity, detail }
}

export function computeAccountSignals(
  account: CreatorAccount,
  conns: Connection[],
  posts: Post[],
  cursors: DiscoveryCursor[],
  quota: QuotaUsage[],
): Signal[] {
  return [
    connectionHealthSignal(conns),
    dataFreshnessSignal(conns, posts, cursors),
    ingestionDegradationSignal(conns, posts, cursors),
    engagementAnomaliesSignal(posts),
    apiQuotaSignal(quota),
    platformIssuesSignal(conns),
    dataQualitySignal(account, posts),
  ]
}

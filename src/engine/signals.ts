import type { Advertiser, AccountFacts, PerformancePoint, Signal } from '../domain/types'
import { splitAtCutover, expectedSalesFor, sustainedDropDays } from './baseline'

const clamp01 = (x: number) => Math.max(0, Math.min(1, x))
const sum = (xs: number[]) => xs.reduce((s, x) => s + x, 0)
const mean = (xs: number[]) => (xs.length ? sum(xs) / xs.length : 0)

export function computeSignals(
  advertiser: Advertiser,
  facts: AccountFacts,
  timeline: PerformancePoint[],
): Signal[] {
  const { pre, post } = splitAtCutover(timeline, advertiser.goLiveDay)
  const expectedFn = (day: number) => expectedSalesFor(pre, day)
  const attributionChanged = facts.attributionWindowPostDays !== facts.attributionWindowPreDays

  if (post.length === 0) {
    return SIGNAL_KINDS.map((kind) => ({ kind, severity: 0, detail: 'Not yet migrated', isArtifact: false }))
  }

  // Revenue: sustained drop vs same-weekday baseline.
  const dropDays = sustainedDropDays(post, expectedFn, 0.15)
  const postSalesMean = mean(post.map((p) => p.sales))
  const expectedMean = mean(post.map((p) => expectedFn(p.day)))
  const dropPct = expectedMean > 0 ? clamp01(1 - postSalesMean / expectedMean) : 0
  const revenueSev = dropDays >= 3 ? clamp01((dropPct - 0.1) / 0.5) : clamp01(dropPct - 0.1)
  const revenue: Signal = {
    kind: 'revenue',
    severity: attributionChanged ? revenueSev * 0.3 : revenueSev,
    detail: `Revenue ${Math.round(dropPct * 100)}% below expected for ${dropDays} day(s)`,
    isArtifact: attributionChanged && dropDays > 0,
  }

  // Conversion rate: did orders/clicks fall post-cutover?
  const preCvr = mean(pre.map((p) => (p.clicks ? p.orders / p.clicks : 0)))
  const postCvr = mean(post.map((p) => (p.clicks ? p.orders / p.clicks : 0)))
  const cvrDrop = preCvr > 0 ? clamp01(1 - postCvr / preCvr) : 0
  const conversionRate: Signal = {
    kind: 'conversionRate',
    severity: attributionChanged ? cvrDrop * 0.2 : clamp01(cvrDrop - 0.1),
    detail: attributionChanged
      ? `Conversion down ${Math.round(cvrDrop * 100)}% — attribution window changed ${facts.attributionWindowPreDays}d→${facts.attributionWindowPostDays}d`
      : `Conversion rate down ${Math.round(cvrDrop * 100)}%`,
    isArtifact: attributionChanged,
  }

  // Traffic: did clicks fall?
  const preClicks = mean(pre.map((p) => p.clicks))
  const postClicks = mean(post.map((p) => p.clicks))
  const clickDrop = preClicks > 0 ? clamp01(1 - postClicks / preClicks) : 0
  const traffic: Signal = {
    kind: 'traffic',
    severity: clamp01(clickDrop - 0.1),
    detail: `Click volume ${Math.round(clickDrop * 100)}% vs baseline`,
    isArtifact: false,
  }

  // Tracking integrity: clicks healthy but orders collapsed => tag not firing.
  const ordersHealthy = postCvr / (preCvr || 1)
  const tracking: Signal = {
    kind: 'trackingIntegrity',
    severity: clickDrop < 0.2 && ordersHealthy < 0.3 ? clamp01(1 - ordersHealthy) : 0,
    detail: clickDrop < 0.2 && ordersHealthy < 0.3
      ? 'Clicks flowing but conversions flatlined — tracking tag likely not firing'
      : 'Tracking nominal',
    isArtifact: false,
  }

  // Partner participation: revenue share of non-migrated partners.
  const lostShare = facts.partners.filter((p) => !p.migrated).reduce((s, p) => s + p.revenueShare, 0)
  const partnerParticipation: Signal = {
    kind: 'partnerParticipation',
    severity: clamp01(lostShare * 1.5),
    detail: lostShare > 0
      ? `${facts.partners.filter((p) => !p.migrated).map((p) => p.name).join(', ')} (${Math.round(lostShare * 100)}% of revenue) not migrated`
      : 'All partners migrated',
    isArtifact: false,
  }

  // Financial parity: commission-rate mismatch pre vs post.
  const rateDelta = facts.commissionRatePre > 0
    ? Math.abs(facts.commissionRatePost - facts.commissionRatePre) / facts.commissionRatePre
    : 0
  const financialParity: Signal = {
    kind: 'financialParity',
    severity: clamp01(rateDelta),
    detail: rateDelta > 0.05
      ? `Commission rate changed ${Math.round(facts.commissionRatePre * 100)}%→${Math.round(facts.commissionRatePost * 100)}%`
      : 'Commission rules match',
    isArtifact: false,
  }

  // Catalog: feed missing post-migration.
  const catalogStatus: Signal = {
    kind: 'catalogStatus',
    severity: facts.catalogItemCountPost === 0 ? 0.8 : 0,
    detail: facts.catalogItemCountPost === 0
      ? 'Product feed did not import (0 items live)'
      : `${facts.catalogItemCountPost} items live`,
    isArtifact: false,
  }

  return [revenue, conversionRate, traffic, tracking, partnerParticipation, financialParity, catalogStatus]
}

const SIGNAL_KINDS = [
  'revenue', 'conversionRate', 'traffic', 'partnerParticipation',
  'trackingIntegrity', 'financialParity', 'catalogStatus',
] as const

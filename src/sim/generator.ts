import type { Advertiser, AccountFacts, Partner } from '../domain/types'
import { DEFAULT_GO_LIVE_DAY } from '../domain/types'
import { makeRng } from './rng'
import type { ScenarioId } from './scenarios'
import { SCENARIOS } from './scenarios'

export interface BeaconRawPoint {
  mid: string
  date: number
  clicks: number
  num_orders: number
  sale_amount: number
  commissions: number
}

export interface CascadeRawPoint {
  CampaignId: string
  Day: number
  Clicks: number
  Actions: number
  Amount: number
  Payout: number
}

export interface SimulatedAccount {
  advertiser: Advertiser
  facts: AccountFacts
  beaconRaw: BeaconRawPoint[]
  cascadeRaw: CascadeRawPoint[]
}

const PRE_DAYS = DEFAULT_GO_LIVE_DAY // 28
const POST_DAYS = 28
const WEEKDAY_FACTOR = [0.85, 1.0, 1.05, 1.05, 1.1, 1.25, 0.7] // Sun..Sat

const NAMES = [
  'Northwind', 'Acme', 'Globex', 'Initech', 'Umbra', 'Vertex', 'Lumen',
  'Cobalt', 'Sterling', 'Meridian', 'Atlas', 'Pinnacle', 'Harbor', 'Kestrel',
]

function makeFacts(id: string, scenario: ScenarioId, rng: () => number): AccountFacts {
  const partners: Partner[] = [
    { id: `${id}-p1`, name: 'CashCompass', migrated: scenario !== 'top-publisher-drop', revenueShare: 0.35 },
    { id: `${id}-p2`, name: 'SaveScout', migrated: true, revenueShare: 0.25 },
    { id: `${id}-p3`, name: 'The Gearlist', migrated: true, revenueShare: 0.2 },
    { id: `${id}-p4`, name: 'PromoPatch', migrated: true, revenueShare: 0.2 },
  ]
  const baseRate = 0.08 + rng() * 0.04
  return {
    advertiserId: id,
    partners,
    commissionRatePre: baseRate,
    commissionRatePost: scenario === 'commission-mismatch' ? baseRate * 2 : baseRate,
    catalogItemCountPre: 1200 + Math.floor(rng() * 800),
    catalogItemCountPost: scenario === 'feed-not-imported' ? 0 : 1200 + Math.floor(rng() * 800),
    attributionWindowPreDays: 30,
    attributionWindowPostDays: scenario === 'attribution-artifact' ? 7 : 30,
  }
}

// Returns the multiplier applied to a post-cutover day's ORDERS/SALES for a scenario.
function postFactor(scenario: ScenarioId, facts: AccountFacts, dayIntoPost: number): number {
  switch (scenario) {
    case 'healthy':
      return 1
    case 'top-publisher-drop': {
      const lost = facts.partners.filter((p) => !p.migrated).reduce((s, p) => s + p.revenueShare, 0)
      return 1 - lost
    }
    case 'tracking-gap':
      return 0.05
    case 'feed-not-imported':
      return 0.6
    case 'attribution-artifact':
      return 0.82
    case 'gradual-decay':
      return Math.max(0.4, 1 - dayIntoPost * 0.02)
    case 'commission-mismatch':
      return 0.9
  }
}

export function generateAccount(index: number, scenario: ScenarioId, seed: number): SimulatedAccount {
  const id = `adv-${index}`
  const rng = makeRng(seed * 1000 + index)
  const facts = makeFacts(id, scenario, rng)

  const baseClicks = 800 + Math.floor(rng() * 1200)
  const baseConv = 0.03 + rng() * 0.02
  const baseAov = 60 + rng() * 90
  const contractValue = 40000 + Math.floor(rng() * 460000)

  const amOwner = ['A. Rivera', 'B. Chen', 'C. Okafor', 'D. Patel'][index % 4]
  const amEmail = amOwner.toLowerCase().replace('. ', '.').replace(/\s+/g, '') + '@beaconpartners.com'

  // Stagger the real-world cutover date per retailer across a ~3-week window around
  // 2026-05-06. Derived from index (not rng) so the synthetic sales stream is unchanged.
  const cutoverOffsetDays = ((index * 13) % 21) - 10
  const goLiveDate = new Date(Date.UTC(2026, 4, 6) + cutoverOffsetDays * 86400000)
    .toISOString()
    .slice(0, 10)

  const advertiser: Advertiser = {
    id,
    name: `${NAMES[index % NAMES.length]} ${Math.floor(index / NAMES.length) + 1}`,
    amOwner,
    amEmail,
    contractValue,
    migrationStatus: 'live',
    goLiveDay: PRE_DAYS,
    goLiveDate,
  }

  const noise = () => 0.9 + rng() * 0.2

  const beaconRaw: BeaconRawPoint[] = []
  for (let d = 0; d < PRE_DAYS; d++) {
    const f = WEEKDAY_FACTOR[d % 7] * noise()
    const clicks = Math.round(baseClicks * f)
    const orders = Math.round(clicks * baseConv)
    const sales = Math.round(orders * baseAov)
    beaconRaw.push({
      mid: id,
      date: d,
      clicks,
      num_orders: orders,
      sale_amount: sales,
      commissions: Math.round(sales * facts.commissionRatePre),
    })
  }

  const cascadeRaw: CascadeRawPoint[] = []
  for (let i = 0; i < POST_DAYS; i++) {
    const d = PRE_DAYS + i
    const f = WEEKDAY_FACTOR[d % 7] * noise()
    const clicks = Math.round(baseClicks * f)
    const factor = postFactor(scenario, facts, i)
    const orders = Math.round(clicks * baseConv * factor)
    const sales = Math.round(orders * baseAov)
    cascadeRaw.push({
      CampaignId: id,
      Day: d,
      Clicks: clicks,
      Actions: orders,
      Amount: sales,
      Payout: Math.round(sales * facts.commissionRatePost),
    })
  }

  return { advertiser, facts, beaconRaw, cascadeRaw }
}

export function generatePortfolio(count: number, seed: number): SimulatedAccount[] {
  const out: SimulatedAccount[] = []
  for (let i = 0; i < count; i++) {
    // Deterministically spread scenarios across the portfolio; keep ~40% healthy.
    const scenario: ScenarioId =
      i % 5 === 1 ? SCENARIOS[(i % (SCENARIOS.length - 1)) + 1].id : 'healthy'
    out.push(generateAccount(i, scenario, seed))
  }
  return out
}

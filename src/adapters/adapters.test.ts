import { describe, it, expect } from 'vitest'
import { normalizeBeacon } from './beacon'
import { normalizeCascade } from './cascade'

describe('adapters', () => {
  it('normalizes a beacon raw row to a canonical PerformancePoint', () => {
    const point = normalizeBeacon({
      mid: 'adv-0', date: 3, clicks: 100, num_orders: 4, sale_amount: 500, commissions: 40,
    })
    expect(point).toEqual({
      advertiserId: 'adv-0', day: 3, platform: 'beacon',
      clicks: 100, orders: 4, sales: 500, commission: 40,
    })
  })

  it('normalizes a cascade raw row to the same canonical shape', () => {
    const point = normalizeCascade({
      CampaignId: 'adv-0', Day: 30, Clicks: 90, Actions: 3, Amount: 360, Payout: 30,
    })
    expect(point).toEqual({
      advertiserId: 'adv-0', day: 30, platform: 'cascade',
      clicks: 90, orders: 3, sales: 360, commission: 30,
    })
  })
})

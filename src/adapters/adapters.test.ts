import { describe, it, expect } from 'vitest'
import { normalizeRakuten } from './rakuten'
import { normalizeImpact } from './impact'

describe('adapters', () => {
  it('normalizes a rakuten raw row to a canonical PerformancePoint', () => {
    const point = normalizeRakuten({
      mid: 'adv-0', date: 3, clicks: 100, num_orders: 4, sale_amount: 500, commissions: 40,
    })
    expect(point).toEqual({
      advertiserId: 'adv-0', day: 3, platform: 'rakuten',
      clicks: 100, orders: 4, sales: 500, commission: 40,
    })
  })

  it('normalizes an impact raw row to the same canonical shape', () => {
    const point = normalizeImpact({
      CampaignId: 'adv-0', Day: 30, Clicks: 90, Actions: 3, Amount: 360, Payout: 30,
    })
    expect(point).toEqual({
      advertiserId: 'adv-0', day: 30, platform: 'impact',
      clicks: 90, orders: 3, sales: 360, commission: 30,
    })
  })
})

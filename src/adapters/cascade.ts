import type { PerformancePoint } from '../domain/types'
import type { CascadeRawPoint } from '../sim/generator'

export function normalizeCascade(r: CascadeRawPoint): PerformancePoint {
  return {
    advertiserId: r.CampaignId,
    day: r.Day,
    platform: 'cascade',
    clicks: r.Clicks,
    orders: r.Actions,
    sales: r.Amount,
    commission: r.Payout,
  }
}

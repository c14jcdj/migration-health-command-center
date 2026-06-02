import { PerformancePoint } from '../domain/types'
import { ImpactRawPoint } from '../sim/generator'

export function normalizeImpact(r: ImpactRawPoint): PerformancePoint {
  return {
    advertiserId: r.CampaignId,
    day: r.Day,
    platform: 'impact',
    clicks: r.Clicks,
    orders: r.Actions,
    sales: r.Amount,
    commission: r.Payout,
  }
}

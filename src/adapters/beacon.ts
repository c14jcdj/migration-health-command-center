import type { PerformancePoint } from '../domain/types'
import type { BeaconRawPoint } from '../sim/generator'

export function normalizeBeacon(r: BeaconRawPoint): PerformancePoint {
  return {
    advertiserId: r.mid,
    day: r.date,
    platform: 'beacon',
    clicks: r.clicks,
    orders: r.num_orders,
    sales: r.sale_amount,
    commission: r.commissions,
  }
}

import type { PerformancePoint } from '../domain/types'
import type { RakutenRawPoint } from '../sim/generator'

export function normalizeRakuten(r: RakutenRawPoint): PerformancePoint {
  return {
    advertiserId: r.mid,
    day: r.date,
    platform: 'rakuten',
    clicks: r.clicks,
    orders: r.num_orders,
    sales: r.sale_amount,
    commission: r.commissions,
  }
}

import type { PerformancePoint } from '../domain/types'
import type { SimulatedAccount } from '../sim/generator'
import { normalizeBeacon } from './beacon'
import { normalizeCascade } from './cascade'

// Joins a simulated account's two platform feeds into one canonical timeline,
// revealing post-cutover days only up to `currentDay` (the demo's clock).
export function reconcile(acct: SimulatedAccount, currentDay: number): PerformancePoint[] {
  const pre = acct.beaconRaw.map(normalizeBeacon).filter((p) => p.day <= currentDay)
  const post = acct.cascadeRaw.map(normalizeCascade).filter((p) => p.day <= currentDay)
  return [...pre, ...post].sort((a, b) => a.day - b.day)
}

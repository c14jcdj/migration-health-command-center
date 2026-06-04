import type { Post } from '../domain/types'
import { daysSince } from '../app/dates'

const clamp01 = (x: number) => Math.max(0, Math.min(1, x))

export interface VolumeDrop {
  last7: number
  prior7: number
  drop: number // 0..1 relative drop, last 7d vs prior 7d
  severity: number // 0..1 after small-baseline damping
}

// Grades each account's last-7-day ingestion against its OWN prior-7-day baseline,
// so high-cadence creators are caught sensitively and low-cadence creators don't
// trip false alarms. Severity is damped when the baseline is small.
export function volumeDrop(posts: Post[]): VolumeDrop {
  let last7 = 0
  let prior7 = 0
  for (const p of posts) {
    const age = daysSince(p.ingestionCreatedAt)
    if (age >= 0 && age < 7) last7++
    else if (age >= 7 && age < 14) prior7++
  }
  if (prior7 === 0) return { last7, prior7, drop: 0, severity: 0 }
  const drop = clamp01(1 - last7 / prior7)
  const baselineWeight = clamp01(prior7 / 5) // full weight once baseline >= 5/week
  return { last7, prior7, drop, severity: clamp01(drop) * baselineWeight }
}

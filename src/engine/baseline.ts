import type { PerformancePoint } from '../domain/types'

export function splitAtCutover(
  timeline: PerformancePoint[],
  goLiveDay: number,
): { pre: PerformancePoint[]; post: PerformancePoint[] } {
  return {
    pre: timeline.filter((p) => p.day < goLiveDay),
    post: timeline.filter((p) => p.day >= goLiveDay),
  }
}

function mean(xs: number[]): number {
  return xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0
}

// Expected sales for a target day, using same-weekday history, falling back to overall mean.
export function expectedSalesFor(pre: PerformancePoint[], targetDay: number): number {
  if (pre.length === 0) return 0
  const weekday = targetDay % 7
  const sameWeekday = pre.filter((p) => p.day % 7 === weekday).map((p) => p.sales)
  if (sameWeekday.length > 0) return mean(sameWeekday)
  return mean(pre.map((p) => p.sales))
}

// Longest consecutive run of post-cutover days whose sales fall below (1 - threshold) * expected.
export function sustainedDropDays(
  post: PerformancePoint[],
  expectedFn: (day: number) => number,
  threshold: number,
): number {
  let best = 0
  let run = 0
  for (const p of post) {
    const expected = expectedFn(p.day)
    if (expected > 0 && p.sales < expected * (1 - threshold)) {
      run++
      best = Math.max(best, run)
    } else {
      run = 0
    }
  }
  return best
}

import { describe, it, expect } from 'vitest'
import { volumeDrop } from './volume'
import type { Post } from '../domain/types'
import { isoDaysAgo } from '../app/dates'

function post(id: string, ingestedDaysAgo: number): Post {
  return {
    id, accountId: 'a1', channel: 'TIKTOK',
    postDate: isoDaysAgo(ingestedDaysAgo), ingestionCreatedAt: isoDaysAgo(ingestedDaysAgo),
    analyticsUpdated: isoDaysAgo(ingestedDaysAgo), impressions: 100, engagementRate: 0.03,
    hasMedia: true, expectsMedia: true, deleted: false,
  }
}

// n posts spread across the [from, to) day-ago window.
function spread(prefix: string, n: number, from: number, to: number): Post[] {
  const out: Post[] = []
  for (let i = 0; i < n; i++) out.push(post(`${prefix}${i}`, from + (i % (to - from))))
  return out
}

describe('volumeDrop', () => {
  it('flags a high-cadence account that drops sharply', () => {
    const posts = [...spread('p', 30, 7, 14), ...spread('r', 6, 0, 7)]
    const v = volumeDrop(posts)
    expect(v.prior7).toBe(30)
    expect(v.last7).toBe(6)
    expect(v.drop).toBeCloseTo(0.8, 1)
    expect(v.severity).toBeGreaterThan(0.7)
  })

  it('stays quiet for a steady low-cadence account', () => {
    const posts = [...spread('p', 2, 7, 14), ...spread('r', 2, 0, 7)]
    const v = volumeDrop(posts)
    expect(v.severity).toBe(0)
  })

  it('damps a low-baseline account that drops to zero (no false critical)', () => {
    const posts = spread('p', 2, 7, 14) // 2 prior, 0 recent
    const v = volumeDrop(posts)
    expect(v.drop).toBe(1)
    expect(v.severity).toBeLessThan(0.5)
  })

  it('returns zero severity when there is no baseline', () => {
    const v = volumeDrop(spread('r', 3, 0, 7))
    expect(v.prior7).toBe(0)
    expect(v.severity).toBe(0)
  })
})

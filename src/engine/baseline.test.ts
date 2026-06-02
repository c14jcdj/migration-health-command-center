import { describe, it, expect } from 'vitest'
import { splitAtCutover, expectedSalesFor, sustainedDropDays } from './baseline'
import type { PerformancePoint } from '../domain/types'

function pt(day: number, platform: 'rakuten' | 'impact', sales: number): PerformancePoint {
  return { advertiserId: 'a', day, platform, clicks: 100, orders: 4, sales, commission: 10 }
}

describe('baseline', () => {
  it('splits a timeline into pre and post by go-live day', () => {
    const tl = [pt(0, 'rakuten', 100), pt(27, 'rakuten', 100), pt(28, 'impact', 100)]
    const { pre, post } = splitAtCutover(tl, 28)
    expect(pre).toHaveLength(2)
    expect(post).toHaveLength(1)
  })

  it('expectedSalesFor uses the same weekday from pre-cutover history', () => {
    const pre = [pt(0, 'rakuten', 100), pt(7, 'rakuten', 200), pt(1, 'rakuten', 999)]
    expect(expectedSalesFor(pre, 28)).toBe(150)
  })

  it('falls back to overall pre mean when a weekday is unseen', () => {
    const pre = [pt(0, 'rakuten', 100), pt(1, 'rakuten', 300)]
    expect(expectedSalesFor(pre, 33)).toBe(200)
  })

  it('counts the longest run of days below the drop threshold', () => {
    const post = [pt(28, 'impact', 50), pt(29, 'impact', 50), pt(30, 'impact', 95), pt(31, 'impact', 40)]
    expect(sustainedDropDays(post, () => 100, 0.2)).toBe(2)
  })
})

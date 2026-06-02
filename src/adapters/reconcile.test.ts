import { describe, it, expect } from 'vitest'
import { reconcile } from './reconcile'
import { generateAccount } from '../sim/generator'

describe('reconcile', () => {
  it('merges pre + post into one sorted timeline, capped at currentDay', () => {
    const acct = generateAccount(0, 'healthy', 1)
    const timeline = reconcile(acct, 34)
    expect(timeline).toHaveLength(28 + 7)
    expect(timeline[0].day).toBe(0)
    expect(timeline[timeline.length - 1].day).toBe(34)
    for (let i = 1; i < timeline.length; i++) {
      expect(timeline[i].day).toBeGreaterThan(timeline[i - 1].day)
    }
  })

  it('shows only pre-cutover data before go-live', () => {
    const acct = generateAccount(0, 'healthy', 1)
    const timeline = reconcile(acct, 10)
    expect(timeline.every((p) => p.platform === 'rakuten')).toBe(true)
    expect(timeline).toHaveLength(11)
  })
})

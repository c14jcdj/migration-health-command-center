import { describe, it, expect } from 'vitest'
import { assessPortfolio, assessAllChannels, sortByHealth, hasExpiringToken, isStale } from './pipeline'
import { generatePortfolio } from '../sim/generator'
import { CHANNELS } from '../domain/types'

describe('pipeline', () => {
  it('assesses every account', () => {
    const sim = generatePortfolio(10, 7)
    expect(assessPortfolio(sim)).toHaveLength(10)
  })

  it('assesses one rollup per channel', () => {
    const sim = generatePortfolio(20, 7)
    const accounts = assessPortfolio(sim)
    const channels = assessAllChannels(sim, accounts)
    expect(channels.map((c) => c.channel).sort()).toEqual([...CHANNELS].sort())
  })

  it('sortByHealth puts the lowest score first', () => {
    const sim = generatePortfolio(20, 7)
    const sorted = sortByHealth(assessPortfolio(sim))
    for (let i = 1; i < sorted.length; i++) {
      expect(sorted[i].health.score).toBeGreaterThanOrEqual(sorted[i - 1].health.score)
    }
  })

  it('hasExpiringToken and isStale are booleans', () => {
    const a = assessPortfolio(generatePortfolio(5, 7))[0]
    expect(typeof hasExpiringToken(a)).toBe('boolean')
    expect(typeof isStale(a)).toBe('boolean')
  })
})

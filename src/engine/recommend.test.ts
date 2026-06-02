import { describe, it, expect } from 'vitest'
import { recommendFor } from './recommend'
import type { Signal } from '../domain/types'

describe('recommendFor', () => {
  it('gives a tracking-specific action and talking point', () => {
    const rec = recommendFor({ kind: 'trackingIntegrity', severity: 0.9, detail: 'tag down', isArtifact: false })
    expect(rec.action.toLowerCase()).toContain('tracking')
    expect(rec.talkingPoint.length).toBeGreaterThan(10)
  })

  it('covers every signal kind', () => {
    const kinds: Signal['kind'][] = ['revenue', 'conversionRate', 'traffic', 'partnerParticipation', 'trackingIntegrity', 'financialParity', 'catalogStatus']
    for (const kind of kinds) {
      const rec = recommendFor({ kind, severity: 0.9, detail: 'x', isArtifact: false })
      expect(rec.action.length).toBeGreaterThan(0)
    }
  })
})

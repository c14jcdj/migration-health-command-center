import { describe, it, expect } from 'vitest'
import { scoreFromSignals, statusFromScore, assess } from './score'
import type { Signal } from '../domain/types'
import { reconcile } from '../adapters/reconcile'
import { generateAccount } from '../sim/generator'

function sig(kind: Signal['kind'], severity: number, isArtifact = false): Signal {
  return { kind, severity, detail: '', isArtifact }
}

describe('scoring', () => {
  it('returns 100 and healthy when all signals are clean', () => {
    const signals = (['revenue', 'conversionRate', 'traffic', 'partnerParticipation', 'trackingIntegrity', 'financialParity', 'catalogStatus'] as const).map((k) => sig(k, 0))
    const { score, status } = scoreFromSignals(signals)
    expect(score).toBe(100)
    expect(status).toBe('healthy')
  })

  it('drives score down and status to critical for a severe revenue loss', () => {
    const signals = [sig('revenue', 1)]
    const { score, status } = scoreFromSignals(signals)
    expect(score).toBeLessThan(65)
    expect(status).toBe('critical')
  })

  it('ignores artifact signals when scoring', () => {
    const real = scoreFromSignals([sig('conversionRate', 1, true)])
    expect(real.score).toBe(100)
  })

  it('maps scores to status tiers', () => {
    expect(statusFromScore(90)).toBe('healthy')
    expect(statusFromScore(70)).toBe('watch')
    expect(statusFromScore(50)).toBe('at-risk')
    expect(statusFromScore(30)).toBe('critical')
  })

  it('prefers a specific cause over the generic revenue symptom (tracking gap)', () => {
    const acct = generateAccount(0, 'tracking-gap', 3)
    const a = assess(acct.advertiser, acct.facts, reconcile(acct, 55))
    expect(a.diagnosis.rootCause?.kind).toBe('trackingIntegrity')
  })

  it('surfaces a commission mismatch as non-healthy', () => {
    const acct = generateAccount(0, 'commission-mismatch', 3)
    const a = assess(acct.advertiser, acct.facts, reconcile(acct, 55))
    expect(a.health.status).not.toBe('healthy')
    expect(a.diagnosis.rootCause?.kind).toBe('financialParity')
  })
})

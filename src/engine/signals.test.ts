import { describe, it, expect } from 'vitest'
import { computeSignals } from './signals'
import { reconcile } from '../adapters/reconcile'
import { generateAccount } from '../sim/generator'

function signalsFor(scenario: Parameters<typeof generateAccount>[1]) {
  const acct = generateAccount(0, scenario, 3)
  const timeline = reconcile(acct, 55)
  return computeSignals(acct.advertiser, acct.facts, timeline)
}

describe('computeSignals', () => {
  it('flags a high-severity revenue signal for top-publisher-drop', () => {
    const s = signalsFor('top-publisher-drop').find((x) => x.kind === 'revenue')!
    expect(s.severity).toBeGreaterThan(0.4)
    expect(s.isArtifact).toBe(false)
  })

  it('flags trackingIntegrity when orders flatline but clicks continue', () => {
    const s = signalsFor('tracking-gap').find((x) => x.kind === 'trackingIntegrity')!
    expect(s.severity).toBeGreaterThan(0.5)
  })

  it('marks the conversion dip as an artifact when the attribution window changed', () => {
    const s = signalsFor('attribution-artifact').find((x) => x.kind === 'conversionRate')!
    expect(s.isArtifact).toBe(true)
  })

  it('flags catalogStatus when the feed did not import', () => {
    const s = signalsFor('feed-not-imported').find((x) => x.kind === 'catalogStatus')!
    expect(s.severity).toBeGreaterThan(0.5)
  })

  it('flags financialParity when commission rate doubled', () => {
    const s = signalsFor('commission-mismatch').find((x) => x.kind === 'financialParity')!
    expect(s.severity).toBeGreaterThan(0.5)
  })

  it('keeps all signals low-severity for a healthy account', () => {
    const signals = signalsFor('healthy')
    expect(signals.every((s) => s.severity < 0.3)).toBe(true)
  })
})

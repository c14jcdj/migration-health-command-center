import { describe, it, expect } from 'vitest'
import { SCENARIOS, scenarioById } from './scenarios'

describe('scenarios', () => {
  it('exposes the seven demo scenarios', () => {
    expect(SCENARIOS.map((s) => s.id).sort()).toEqual(
      [
        'attribution-artifact',
        'commission-mismatch',
        'feed-not-imported',
        'gradual-decay',
        'healthy',
        'top-publisher-drop',
        'tracking-gap',
      ].sort(),
    )
  })

  it('looks up a scenario by id', () => {
    expect(scenarioById('healthy').id).toBe('healthy')
  })

  it('marks attribution-artifact as a measurement-only change', () => {
    expect(scenarioById('attribution-artifact').isMeasurementOnly).toBe(true)
    expect(scenarioById('top-publisher-drop').isMeasurementOnly).toBe(false)
  })
})

import { describe, it, expect } from 'vitest'
import { SCENARIOS } from './scenarios'

describe('scenarios', () => {
  it('includes healthy plus nine failure modes', () => {
    expect(SCENARIOS[0]).toBe('healthy')
    expect(SCENARIOS).toHaveLength(10)
  })
})

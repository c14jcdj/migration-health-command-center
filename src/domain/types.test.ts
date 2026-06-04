import { describe, it, expect } from 'vitest'
import { CHANNELS, SIGNAL_KINDS } from './types'

describe('domain types', () => {
  it('exposes the four channels', () => {
    expect(CHANNELS).toEqual(['INSTAGRAM', 'TIKTOK', 'FACEBOOK', 'YOUTUBE'])
  })

  it('exposes the seven signal kinds', () => {
    expect(SIGNAL_KINDS).toHaveLength(7)
    expect(SIGNAL_KINDS).toContain('connectionHealth')
    expect(SIGNAL_KINDS).toContain('dataQuality')
  })
})

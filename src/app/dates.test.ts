import { describe, it, expect } from 'vitest'
import { daysSince, daysUntil, isoDaysAgo, isoDaysFromNow } from './dates'

describe('dates', () => {
  it('isoDaysAgo and daysSince are inverses', () => {
    expect(daysSince(isoDaysAgo(5))).toBe(5)
  })

  it('isoDaysFromNow and daysUntil are inverses', () => {
    expect(daysUntil(isoDaysFromNow(10))).toBe(10)
  })

  it('a future date has positive daysUntil and negative daysSince', () => {
    const future = isoDaysFromNow(3)
    expect(daysUntil(future)).toBe(3)
    expect(daysSince(future)).toBe(-3)
  })
})

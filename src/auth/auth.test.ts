import { describe, it, expect } from 'vitest'
import { checkCredentials, DEMO_EMAIL, DEMO_PASSWORD } from './auth'

describe('checkCredentials', () => {
  it('accepts the demo credentials', () => {
    expect(checkCredentials(DEMO_EMAIL, DEMO_PASSWORD)).toBe(true)
  })

  it('is case-insensitive and trims the email', () => {
    expect(checkCredentials('  DEMO@BeaconPartners.com ', DEMO_PASSWORD)).toBe(true)
  })

  it('rejects a wrong password', () => {
    expect(checkCredentials(DEMO_EMAIL, 'wrong')).toBe(false)
  })

  it('rejects a wrong email', () => {
    expect(checkCredentials('someone@else.com', DEMO_PASSWORD)).toBe(false)
  })
})

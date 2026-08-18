import { describe, it, expect } from 'vitest'
import { generateAccount, generatePortfolio } from './generator'

describe('generateAccount', () => {
  it('produces 28 pre-cutover beacon rows and 28 post-cutover cascade rows', () => {
    const acct = generateAccount(0, 'healthy', 7)
    expect(acct.beaconRaw).toHaveLength(28)
    expect(acct.cascadeRaw).toHaveLength(28)
    expect(acct.beaconRaw.every((r) => r.date < 28)).toBe(true)
    expect(acct.cascadeRaw.every((r) => r.Day >= 28)).toBe(true)
  })

  it('is deterministic for a given index+seed', () => {
    const a = generateAccount(3, 'healthy', 1)
    const b = generateAccount(3, 'healthy', 1)
    expect(a.beaconRaw).toEqual(b.beaconRaw)
    expect(a.cascadeRaw).toEqual(b.cascadeRaw)
  })

  it('drops post-cutover orders to near zero for tracking-gap', () => {
    const acct = generateAccount(1, 'tracking-gap', 5)
    const postOrders = acct.cascadeRaw.reduce((s, r) => s + r.Actions, 0)
    const preOrders = acct.beaconRaw.reduce((s, r) => s + r.num_orders, 0)
    expect(postOrders).toBeLessThan(preOrders * 0.25)
    const postClicks = acct.cascadeRaw.reduce((s, r) => s + r.Clicks, 0)
    expect(postClicks).toBeGreaterThan(0)
  })

  it('keeps post-cutover orders healthy for the healthy scenario', () => {
    const acct = generateAccount(2, 'healthy', 5)
    const postOrders = acct.cascadeRaw.reduce((s, r) => s + r.Actions, 0)
    const preOrders = acct.beaconRaw.reduce((s, r) => s + r.num_orders, 0)
    expect(postOrders).toBeGreaterThan(preOrders * 0.7)
  })

  it('generatePortfolio returns the requested count', () => {
    expect(generatePortfolio(12, 99)).toHaveLength(12)
  })

  it('gives each advertiser an account-manager email derived from the AM name', () => {
    const acct = generateAccount(0, 'healthy', 7)
    expect(acct.advertiser.amEmail).toMatch(/^[a-z]\.[a-z]+@beaconpartners\.com$/)
  })

  it('staggers a real cutover date per retailer (YYYY-MM-DD, varies by index)', () => {
    const a0 = generateAccount(0, 'healthy', 7).advertiser.goLiveDate
    const a1 = generateAccount(1, 'healthy', 7).advertiser.goLiveDate
    expect(a0).toMatch(/^2026-\d{2}-\d{2}$/)
    expect(a0).not.toEqual(a1)
  })
})

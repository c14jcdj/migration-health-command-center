import { describe, it, expect } from 'vitest'
import { assessPortfolio } from './pipeline'
import { generatePortfolio } from '../sim/generator'

describe('assessPortfolio', () => {
  it('produces one assessment per account', () => {
    const sim = generatePortfolio(10, 7)
    const assessments = assessPortfolio(sim, 55)
    expect(assessments).toHaveLength(10)
  })

  it('all accounts look healthy on the day before cutover', () => {
    const sim = generatePortfolio(10, 7)
    const assessments = assessPortfolio(sim, 27)
    expect(assessments.every((a) => a.health.status === 'healthy')).toBe(true)
  })

  it('surfaces at least one at-risk/critical account after full cutover', () => {
    const sim = generatePortfolio(20, 7)
    const assessments = assessPortfolio(sim, 55)
    const risky = assessments.filter((a) => a.health.status === 'at-risk' || a.health.status === 'critical')
    expect(risky.length).toBeGreaterThan(0)
  })

  it('includes a commission-mismatch account among non-healthy accounts', () => {
    const sim = generatePortfolio(30, 7)
    const assessments = assessPortfolio(sim, 55)
    // at least one non-healthy account has financialParity as its root cause
    const hasFinancial = assessments.some(
      (a) => a.health.status !== 'healthy' && a.diagnosis.rootCause?.kind === 'financialParity',
    )
    expect(hasFinancial).toBe(true)
  })
})

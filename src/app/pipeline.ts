import type { AccountAssessment } from '../domain/types'
import type { SimulatedAccount } from '../sim/generator'
import { reconcile } from '../adapters/reconcile'
import { assess } from '../engine/score'

// Runs the full sim -> adapters -> engine path for every account at a given clock day.
export function assessPortfolio(sim: SimulatedAccount[], currentDay: number): AccountAssessment[] {
  return sim.map((acct) => {
    const timeline = reconcile(acct, currentDay)
    return assess(acct.advertiser, acct.facts, timeline)
  })
}

export function sortByRisk(assessments: AccountAssessment[]): AccountAssessment[] {
  return [...assessments].sort((a, b) => b.health.dollarsAtRisk - a.health.dollarsAtRisk)
}

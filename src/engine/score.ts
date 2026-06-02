import type {
  Advertiser, AccountFacts, PerformancePoint, Signal, SignalKind, Diagnosis, HealthStatus, HealthScore, AccountAssessment,
} from '../domain/types'
import { computeSignals } from './signals'
import { recommendFor } from './recommend'

export const WEIGHTS: Record<Signal['kind'], number> = {
  revenue: 65,
  conversionRate: 25,
  trackingIntegrity: 15,
  partnerParticipation: 10,
  financialParity: 30,
  catalogStatus: 5,
  traffic: 10,
}

export function scoreFromSignals(signals: Signal[]): { score: number; status: HealthStatus } {
  let penalty = 0
  for (const s of signals) {
    if (s.isArtifact) continue
    penalty += s.severity * WEIGHTS[s.kind]
  }
  const score = Math.max(0, Math.round(100 - penalty))
  return { score, status: statusFromScore(score) }
}

export function statusFromScore(score: number): HealthStatus {
  if (score >= 85) return 'healthy'
  if (score >= 65) return 'watch'
  if (score >= 40) return 'at-risk'
  return 'critical'
}

// Generic symptoms vs specific causes. When a specific cause is clearly present,
// it should be the headline root cause (so the playbook shows the specific action),
// not the downstream revenue/conversion symptom it produced.
const SYMPTOM_KINDS: SignalKind[] = ['revenue', 'conversionRate', 'traffic']

function rootCause(signals: Signal[]): Signal | null {
  const real = signals.filter((s) => !s.isArtifact && s.severity > 0.1)
  if (real.length === 0) return null
  const causes = real.filter((s) => !SYMPTOM_KINDS.includes(s.kind))
  const pool = causes.some((s) => s.severity > 0.4) ? causes : real
  return pool.reduce((a, b) => (b.severity > a.severity ? b : a))
}

export function assess(
  advertiser: Advertiser,
  facts: AccountFacts,
  timeline: PerformancePoint[],
): AccountAssessment {
  const signals = computeSignals(advertiser, facts, timeline)
  const { score, status } = scoreFromSignals(signals)
  const diagnosis: Diagnosis = { signals, rootCause: rootCause(signals) }
  const health: HealthScore = {
    advertiserId: advertiser.id,
    score,
    status,
    dollarsAtRisk: Math.round((advertiser.contractValue * (100 - score)) / 100),
  }
  return {
    advertiser,
    facts,
    timeline,
    diagnosis,
    health,
    recommendation: diagnosis.rootCause ? recommendFor(diagnosis.rootCause) : null,
  }
}

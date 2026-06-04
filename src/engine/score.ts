import type {
  Signal, SignalKind, HealthStatus, Diagnosis, AccountBundle, AccountAssessment,
} from '../domain/types'
import { computeAccountSignals } from './signals'

export const WEIGHTS: Record<SignalKind, number> = {
  connectionHealth: 40,
  dataFreshness: 30,
  ingestionDegradation: 45,
  engagementAnomalies: 20,
  apiQuota: 25,
  platformIssues: 15,
  dataQuality: 15,
}

export function scoreFromSignals(signals: Signal[]): { score: number; status: HealthStatus } {
  let penalty = 0
  for (const s of signals) penalty += s.severity * WEIGHTS[s.kind]
  const score = Math.max(0, Math.round(100 - penalty))
  return { score, status: statusFromScore(score) }
}

export function statusFromScore(score: number): HealthStatus {
  if (score >= 85) return 'healthy'
  if (score >= 65) return 'watch'
  if (score >= 40) return 'at-risk'
  return 'critical'
}

export function rootCause(signals: Signal[]): Signal | null {
  const real = signals.filter((s) => s.severity > 0.1)
  if (real.length === 0) return null
  return real.reduce((a, b) => (b.severity > a.severity ? b : a))
}

export function assessAccount(bundle: AccountBundle): AccountAssessment {
  const signals = computeAccountSignals(
    bundle.account, bundle.connections, bundle.posts, bundle.cursors, bundle.quota,
  )
  const { score, status } = scoreFromSignals(signals)
  const diagnosis: Diagnosis = { signals, rootCause: rootCause(signals) }
  return { ...bundle, diagnosis, health: { score, status } }
}

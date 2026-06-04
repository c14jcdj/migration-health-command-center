// Failure modes injected into the synthetic portfolio so every signal has something
// real to detect. 'healthy' accounts carry none.
export type ScenarioId =
  | 'healthy'
  | 'token-expired'
  | 'stale-sync'
  | 'silent-volume-drop'
  | 'zero-impressions'
  | 'quota-exhausted'
  | 'platform-errors'
  | 'missing-followers'
  | 'incomplete-cursor'
  | 'soft-delete-surge'

export const SCENARIOS: ScenarioId[] = [
  'healthy',
  'token-expired',
  'stale-sync',
  'silent-volume-drop',
  'zero-impressions',
  'quota-exhausted',
  'platform-errors',
  'missing-followers',
  'incomplete-cursor',
  'soft-delete-surge',
]

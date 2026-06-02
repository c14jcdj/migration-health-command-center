export type ScenarioId =
  | 'healthy'
  | 'top-publisher-drop'
  | 'tracking-gap'
  | 'commission-mismatch'
  | 'feed-not-imported'
  | 'attribution-artifact'
  | 'gradual-decay'

export interface Scenario {
  id: ScenarioId
  label: string
  // true => the post-cutover dip is a measurement change, not lost revenue
  isMeasurementOnly: boolean
}

export const SCENARIOS: Scenario[] = [
  { id: 'healthy', label: 'Healthy migration', isMeasurementOnly: false },
  { id: 'top-publisher-drop', label: 'Top publisher did not migrate', isMeasurementOnly: false },
  { id: 'tracking-gap', label: 'Tracking tag not firing', isMeasurementOnly: false },
  { id: 'commission-mismatch', label: 'Commission rule mismatch', isMeasurementOnly: false },
  { id: 'feed-not-imported', label: 'Product feed not imported', isMeasurementOnly: false },
  { id: 'attribution-artifact', label: 'Attribution window changed', isMeasurementOnly: true },
  { id: 'gradual-decay', label: 'Gradual decay', isMeasurementOnly: false },
]

export function scenarioById(id: ScenarioId): Scenario {
  const s = SCENARIOS.find((x) => x.id === id)
  if (!s) throw new Error(`Unknown scenario: ${id}`)
  return s
}

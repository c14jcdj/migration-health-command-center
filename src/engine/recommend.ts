import type { Signal, SignalKind, Recommendation } from '../domain/types'

const PLAYBOOK: Record<SignalKind, Recommendation> = {
  trackingIntegrity: {
    action: 'Re-validate the impact.com tracking tag and event firing; restore conversion capture today.',
    talkingPoint: 'We proactively caught a tracking gap affecting your conversions during the platform move and are restoring it now — no action needed on your side.',
  },
  partnerParticipation: {
    action: 'Re-recruit and re-onboard the top partner(s) that did not migrate; confirm links are live.',
    talkingPoint: 'We noticed one of your highest-value partners had not completed onboarding on the new platform and are personally re-establishing that relationship.',
  },
  revenue: {
    action: 'Audit the full migration checklist for this account; compare partner, tracking, and feed parity vs. baseline.',
    talkingPoint: 'We are seeing a revenue dip post-migration, have already diagnosed the cause, and have a remediation plan in motion.',
  },
  conversionRate: {
    action: 'Confirm conversion-tracking parity and attribution settings match the pre-migration configuration.',
    talkingPoint: 'We are reviewing your conversion tracking to ensure the new platform reports exactly as before.',
  },
  financialParity: {
    action: 'Correct the commission rule to match the contracted rate; recalculate affected payouts.',
    talkingPoint: 'We identified a commission configuration discrepancy from the migration and are correcting it so payouts stay accurate.',
  },
  catalogStatus: {
    action: 'Re-import the product feed and confirm item counts match the source catalog.',
    talkingPoint: 'We caught that your product feed did not fully import and are reloading it so partners can promote your full catalog again.',
  },
  traffic: {
    action: 'Investigate the click-volume drop; verify partner links and redirects survived migration.',
    talkingPoint: 'We are looking into a traffic dip and verifying every partner link migrated correctly.',
  },
}

export function recommendFor(rootCause: Signal): Recommendation {
  return PLAYBOOK[rootCause.kind]
}

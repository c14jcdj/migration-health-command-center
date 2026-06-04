// The app's "current date" — all freshness/expiry math is relative to this fixed day
// so the synthetic demo is deterministic.
const TODAY = new Date('2026-06-02T00:00:00Z')

function parse(iso: string): Date {
  return new Date(iso + 'T00:00:00Z')
}

export function formatDate(iso: string): string {
  return parse(iso).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
}

// Whole days between `iso` and today. Past => positive, future => negative.
export function daysSince(iso: string): number {
  return Math.round((TODAY.getTime() - parse(iso).getTime()) / 86400000)
}

// Whole days from today until `iso`. Future => positive, past => negative.
export function daysUntil(iso: string): number {
  return -daysSince(iso)
}

export function isoDaysAgo(n: number): string {
  return new Date(TODAY.getTime() - n * 86400000).toISOString().slice(0, 10)
}

export function isoDaysFromNow(n: number): string {
  return isoDaysAgo(-n)
}

// The app's "current date" — the fully-migrated view is presented as of this day.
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

export function daysSince(iso: string): number {
  return Math.round((TODAY.getTime() - parse(iso).getTime()) / 86400000)
}

import { DEFAULT_GO_LIVE_DAY } from '../domain/types'

// Timeline day index DEFAULT_GO_LIVE_DAY (the cutover) corresponds to this real-world
// go-live date — chosen so the fully-migrated view (~day +27) lands in early June 2026,
// just after the April 2026 alliance announcement.
const CUTOVER_DATE = new Date('2026-05-06T00:00:00Z')

export function dateForDay(day: number): Date {
  const d = new Date(CUTOVER_DATE)
  d.setUTCDate(d.getUTCDate() + (day - DEFAULT_GO_LIVE_DAY))
  return d
}

export function formatDate(d: Date): string {
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
}

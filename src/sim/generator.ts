import type { Channel } from '../domain/types'
import { CHANNELS } from '../domain/types'
import { isoDaysAgo, isoDaysFromNow } from '../app/dates'
import { makeRng } from './rng'
import { normalizeBundle } from '../adapters/normalize'
import type {
  RawAccount, RawConnection, RawPost, RawCursor, RawQuota, RawAccountBundle,
} from '../api/types'
import type { AccountBundle } from '../domain/types'
import type { ScenarioId } from './scenarios'
import { SCENARIOS } from './scenarios'

const HANDLES = [
  'northwind', 'acmecreates', 'globexgo', 'initechlife', 'umbravibes', 'vertexdaily',
  'lumenstudio', 'cobaltclips', 'sterlingsnap', 'meridianmedia', 'atlasreels', 'pinnaclepov',
  'harborhour', 'kestrelkit',
]
const OWNERS = ['A. Rivera', 'B. Chen', 'C. Okafor', 'D. Patel']

// Channels this account connects to: 1–3, deterministic from the index.
function channelsFor(index: number): Channel[] {
  const n = 1 + (index % 3)
  const start = index % CHANNELS.length
  const out: Channel[] = []
  for (let i = 0; i < n; i++) out.push(CHANNELS[(start + i) % CHANNELS.length])
  return out
}

function ownerEmail(owner: string): string {
  return owner.toLowerCase().replace('. ', '.').replace(/\s+/g, '') + '@rakuten.com'
}

export function generateRawAccount(index: number, scenario: ScenarioId, seed: number): RawAccountBundle {
  const id = `acct-${index}`
  const rng = makeRng(seed * 1000 + index)
  const owner = OWNERS[index % OWNERS.length]
  const channels = channelsFor(index)

  const account: RawAccount = {
    id,
    handle: `@${HANDLES[index % HANDLES.length]}${Math.floor(index / HANDLES.length) + 1}`,
    display_name: HANDLES[index % HANDLES.length].replace(/^\w/, (m) => m.toUpperCase()),
    owner,
    owner_email: ownerEmail(owner),
    connected: true,
    followers: scenario === 'missing-followers' ? null : 1000 + Math.floor(rng() * 900000),
  }

  // --- Connections (one per channel) ---
  const connections: RawConnection[] = channels.map((channel, ci) => {
    const cid = `${id}-${channel.toLowerCase()}`
    const raw: RawConnection = {
      id: cid,
      account_id: id,
      channel,
      active: true,
      invalid: false,
      connected: true,
      token_expires_at: isoDaysFromNow(20 + Math.floor(rng() * 50)),
      last_synced_at: isoDaysAgo(Math.floor(rng() * 2)),
      service_error_code: null,
      refresh_failures: 0,
      refresh_attempts: 8 + Math.floor(rng() * 6),
    }
    // Apply the scenario to the FIRST connection only.
    if (ci === 0) {
      if (scenario === 'token-expired') {
        raw.token_expires_at = isoDaysAgo(2)
        raw.invalid = true
        raw.active = false
      } else if (scenario === 'stale-sync') {
        raw.last_synced_at = isoDaysAgo(9)
      } else if (scenario === 'platform-errors') {
        raw.service_error_code = 'HTTP_503'
        raw.refresh_failures = raw.refresh_attempts
      }
    }
    return raw
  })

  const primaryChannel = channels[0]

  // --- Posts (trailing 21 days) ---
  // baseCadence = posts per week the account normally produces.
  const baseCadence = 3 + Math.floor(rng() * 18) // 3..20 / week
  const posts: RawPost[] = []
  let pi = 0
  function emitPostsForWindow(weekIndex: number, count: number) {
    for (let k = 0; k < count; k++) {
      const ageDays = weekIndex * 7 + Math.floor(rng() * 7)
      const channel = channels[Math.floor(rng() * channels.length)]
      const ingestLagDays = scenario === 'stale-sync' && weekIndex === 0 ? 4 : Math.floor(rng() * 2)
      const recent = weekIndex === 0
      const raw: RawPost = {
        id: `${id}-post-${pi++}`,
        account_id: id,
        channel,
        posted_at: isoDaysAgo(ageDays),
        ingested_at: isoDaysAgo(Math.max(0, ageDays - ingestLagDays)),
        analytics_updated_at: isoDaysAgo(Math.max(0, ageDays - ingestLagDays - 1)),
        impressions: 500 + Math.floor(rng() * 9000),
        engagement_rate: 0.02 + rng() * 0.05,
        has_media: true,
        expects_media: true,
        deleted: false,
      }
      // A soft-delete surge spans the whole trailing window (not just this week),
      // so a meaningful fraction of recent records are flagged deleted.
      if (scenario === 'soft-delete-surge' && k % 2 === 0) {
        raw.deleted = true
      }
      if (recent) {
        if (scenario === 'zero-impressions') {
          raw.impressions = 0
          raw.analytics_updated_at = null
        } else if (scenario === 'missing-followers' && k % 3 === 0) {
          raw.has_media = false
        }
      }
      posts.push(raw)
    }
  }
  // weeks 2 and 1 (prior) at baseline; week 0 (recent) reduced for the drop scenario.
  emitPostsForWindow(2, baseCadence)
  emitPostsForWindow(1, baseCadence)
  const recentCount = scenario === 'silent-volume-drop' ? 0 : baseCadence
  emitPostsForWindow(0, recentCount)

  // --- Discovery cursors (one per connection) ---
  const cursors: RawCursor[] = connections.map((c, ci) => ({
    connection_id: c.id,
    last_run: scenario === 'stale-sync' && ci === 0 ? isoDaysAgo(9) : isoDaysAgo(Math.floor(rng() * 2)),
    complete: !(scenario === 'incomplete-cursor' && ci === 0),
  }))

  // --- Quota (trailing 14 days for each channel the account uses) ---
  const quota: RawQuota[] = []
  for (const channel of channels) {
    const limit = 10000
    for (let d = 13; d >= 0; d--) {
      let used = Math.floor(limit * (0.3 + rng() * 0.3))
      if (scenario === 'quota-exhausted' && channel === primaryChannel && d <= 2) {
        used = limit // exhausted in the last few days
      }
      quota.push({ channel, day: isoDaysAgo(d), used, limit })
    }
  }

  return { account, connections, posts, cursors, quota }
}

export function generateAccount(index: number, scenario: ScenarioId, seed: number): AccountBundle {
  return normalizeBundle(generateRawAccount(index, scenario, seed))
}

export function generateRawPortfolio(count: number, seed: number): RawAccountBundle[] {
  const out: RawAccountBundle[] = []
  for (let i = 0; i < count; i++) {
    // ~60% healthy; the rest cycle through the nine failure modes deterministically.
    const scenario: ScenarioId =
      i % 5 < 2 ? SCENARIOS[1 + (i % (SCENARIOS.length - 1))] : 'healthy'
    out.push(generateRawAccount(i, scenario, seed))
  }
  return out
}

export function generatePortfolio(count: number, seed: number): AccountBundle[] {
  return generateRawPortfolio(count, seed).map(normalizeBundle)
}

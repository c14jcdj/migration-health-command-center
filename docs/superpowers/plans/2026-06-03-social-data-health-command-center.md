# Social Data Health Command Center Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Repoint the app from impact.com migration monitoring to social-data-pipeline monitoring — a Creator Accounts view and a Platform Health view, driven by seven signal categories and a severity-ranked needs-attention queue.

**Architecture:** Keep the existing layered design (`domain → sim → adapters → engine → app → ui`). Replace the domain model (accounts/connections/posts/quota), the engine signals (7 monitoring categories → 0–100 health score + status, per account and per channel), the synthetic generator, and the UI (two views reusing the board/queue/KPI/drilldown patterns). Remove the recommendations playbook, the Jira workflow, the time machine, and all dollar framing.

**Tech Stack:** React 18 + TypeScript + Vite, React Router, Tailwind, Vitest + Testing Library. Deterministic seeded RNG (`src/sim/rng.ts`, unchanged). ISO `YYYY-MM-DD` date strings throughout, compared against a fixed "today" in `src/app/dates.ts`.

**Conventions to follow (from the existing codebase):**
- Pure functions in `engine/`, fully unit-tested. `clamp01 = (x) => Math.max(0, Math.min(1, x))`.
- Health status thresholds reused: `≥85 healthy, ≥65 watch, ≥40 at-risk, else critical`.
- Score = `100 − Σ(severity × weight)`, rounded, floored at 0.
- Tests: `import { describe, it, expect } from 'vitest'`; component tests use `@testing-library/react` and wrap UI in `<DashboardProvider seed={7} count={N}>` + `<MemoryRouter>`.
- Run the whole suite with `npm run test -- --run`. Build with `npm run build`.

---

## File map

**Replace (same path, new contents):**
- `src/domain/types.ts` — new canonical types
- `src/app/dates.ts` — add `daysUntil`, `isoDaysAgo`, `isoDaysFromNow`
- `src/app/pipeline.ts` — assess portfolio + channels + filter predicates
- `src/app/store.tsx` — provide account + channel assessments
- `src/sim/generator.ts` — generate accounts/connections/posts/cursors/quota
- `src/sim/scenarios.ts` — failure scenario ids
- `src/ui/Layout.tsx` — nav tabs + subtitle
- `src/ui/MethodologyModal.tsx` — rewritten copy
- `src/App.tsx` — new routes

**Create:**
- `src/adapters/normalize.ts` — raw platform payload → canonical
- `src/engine/volume.ts` — silent volume-drop detector
- `src/engine/signals.ts` — overwrite with the 7 account signal calculators
- `src/engine/score.ts` — overwrite with new weights + `assessAccount`
- `src/engine/channel.ts` — channel rollup
- `src/ui/AccountsView.tsx` — Creator Accounts view (replaces `DashboardHome`)
- `src/ui/AccountKpiStrip.tsx` — KPI strip (replaces `KpiStrip`)
- `src/ui/AccountBoard.tsx` — account cards (replaces `PortfolioBoard`)
- `src/ui/NeedsAttentionQueue.tsx` — ranked queue (replaces `AtRiskQueue`)
- `src/ui/AccountPage.tsx` — account drilldown (replaces `RetailerPage`/`AccountDrilldown`)
- `src/ui/PlatformsView.tsx` — channel cards
- `src/ui/PlatformPage.tsx` — channel drilldown
- Tests alongside each (`*.test.ts` / `*.test.tsx`)

**Delete (migration-specific, replaced in place):**
- `src/engine/baseline.ts` + `src/engine/baseline.test.ts`
- `src/engine/recommend.ts` + `src/engine/recommend.test.ts`
- `src/engine/signals.test.ts`, `src/engine/score.test.ts` (rewritten)
- `src/adapters/impact.ts`, `src/adapters/rakuten.ts`, `src/adapters/reconcile.ts`, `src/adapters/adapters.test.ts`, `src/adapters/reconcile.test.ts`
- `src/app/workflow.tsx`
- `src/sim/scenarios.test.ts` (rewritten)
- `src/ui/DashboardHome.tsx`, `src/ui/KpiStrip.tsx`, `src/ui/KpiStrip.test.tsx`, `src/ui/PortfolioBoard.tsx`, `src/ui/PortfolioBoard.test.tsx`, `src/ui/AtRiskQueue.tsx`, `src/ui/RetailerPage.tsx`, `src/ui/RetailerPage.test.tsx`, `src/ui/AccountDrilldown.tsx`, `src/ui/AccountDrilldown.test.tsx`, `src/ui/PlaybookPanel.tsx`, `src/ui/WorkflowControl.tsx`

---

## Task 1: Domain types

**Files:**
- Replace: `src/domain/types.ts`
- Test: `src/domain/types.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// src/domain/types.test.ts
import { describe, it, expect } from 'vitest'
import { CHANNELS, SIGNAL_KINDS } from './types'

describe('domain types', () => {
  it('exposes the four channels', () => {
    expect(CHANNELS).toEqual(['INSTAGRAM', 'TIKTOK', 'FACEBOOK', 'YOUTUBE'])
  })

  it('exposes the seven signal kinds', () => {
    expect(SIGNAL_KINDS).toHaveLength(7)
    expect(SIGNAL_KINDS).toContain('connectionHealth')
    expect(SIGNAL_KINDS).toContain('dataQuality')
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- --run src/domain/types.test.ts`
Expected: FAIL — `CHANNELS`/`SIGNAL_KINDS` not exported (old file has migration types).

- [ ] **Step 3: Replace the types file**

```ts
// src/domain/types.ts
export type Channel = 'INSTAGRAM' | 'TIKTOK' | 'FACEBOOK' | 'YOUTUBE'
export const CHANNELS: Channel[] = ['INSTAGRAM', 'TIKTOK', 'FACEBOOK', 'YOUTUBE']

export interface CreatorAccount {
  id: string
  handle: string // e.g. '@northwind'
  displayName: string
  owner: string // managing analyst
  ownerEmail: string
  connected: boolean
  followers: number | null // null => data-quality gap
}

export interface Connection {
  id: string
  accountId: string
  channel: Channel
  active: boolean
  invalid: boolean
  connected: boolean
  tokenExpiresAt: string // ISO YYYY-MM-DD
  lastConnectionSyncedAt: string // ISO
  serviceErrorCode: string | null // null => no platform error
  refreshFailures: number // recent token-refresh failures
  refreshAttempts: number // recent token-refresh attempts
}

export interface Post {
  id: string
  accountId: string
  channel: Channel
  postDate: string // ISO
  ingestionCreatedAt: string // ISO
  analyticsUpdated: string | null // ISO, null => analytics missing
  impressions: number
  engagementRate: number // 0..1
  hasMedia: boolean
  expectsMedia: boolean
  deleted: boolean // soft delete
}

export interface DiscoveryCursor {
  connectionId: string
  lastRun: string // ISO
  complete: boolean
}

export interface QuotaUsage {
  channel: Channel
  day: string // ISO
  used: number
  limit: number
}

export type SignalKind =
  | 'connectionHealth'
  | 'dataFreshness'
  | 'ingestionDegradation'
  | 'engagementAnomalies'
  | 'apiQuota'
  | 'platformIssues'
  | 'dataQuality'

export const SIGNAL_KINDS: SignalKind[] = [
  'connectionHealth',
  'dataFreshness',
  'ingestionDegradation',
  'engagementAnomalies',
  'apiQuota',
  'platformIssues',
  'dataQuality',
]

export const SIGNAL_LABEL: Record<SignalKind, string> = {
  connectionHealth: 'Connection Health',
  dataFreshness: 'Data Freshness',
  ingestionDegradation: 'Ingestion Degradation',
  engagementAnomalies: 'Engagement Anomalies',
  apiQuota: 'API Quota',
  platformIssues: 'Platform Issues',
  dataQuality: 'Data Quality',
}

export interface Signal {
  kind: SignalKind
  severity: number // 0 (fine) .. 1 (critical)
  detail: string
}

export interface Diagnosis {
  signals: Signal[]
  rootCause: Signal | null // highest-severity signal
}

export type HealthStatus = 'healthy' | 'watch' | 'at-risk' | 'critical'

export interface HealthScore {
  score: number // 0..100
  status: HealthStatus
}

// One account plus all the raw data the engine reads to assess it.
export interface AccountBundle {
  account: CreatorAccount
  connections: Connection[]
  posts: Post[]
  cursors: DiscoveryCursor[]
  quota: QuotaUsage[]
}

export interface AccountAssessment extends AccountBundle {
  diagnosis: Diagnosis
  health: HealthScore
}

export interface ChannelAssessment {
  channel: Channel
  connectionCount: number
  validPct: number // active && !invalid
  refreshFailureRate: number
  errorRate: number // connections with a serviceErrorCode
  quotaUsedPct: number // latest used/limit
  errorCodes: Record<string, number> // serviceErrorCode -> count
  diagnosis: Diagnosis
  health: HealthScore
  accountIds: string[] // unhealthy accounts connected on this channel
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- --run src/domain/types.test.ts`
Expected: PASS. (Other files will not compile yet — that is expected until later tasks; the Vitest run for this single file passes.)

- [ ] **Step 5: Commit**

```bash
git add src/domain/types.ts src/domain/types.test.ts
git commit -m "feat: social-pipeline domain model (accounts, connections, posts, quota)"
```

---

## Task 2: Date helpers

**Files:**
- Replace: `src/app/dates.ts`
- Test: `src/app/dates.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// src/app/dates.test.ts
import { describe, it, expect } from 'vitest'
import { daysSince, daysUntil, isoDaysAgo, isoDaysFromNow } from './dates'

describe('dates', () => {
  it('isoDaysAgo and daysSince are inverses', () => {
    expect(daysSince(isoDaysAgo(5))).toBe(5)
  })

  it('isoDaysFromNow and daysUntil are inverses', () => {
    expect(daysUntil(isoDaysFromNow(10))).toBe(10)
  })

  it('a future date has positive daysUntil and negative daysSince', () => {
    const future = isoDaysFromNow(3)
    expect(daysUntil(future)).toBe(3)
    expect(daysSince(future)).toBe(-3)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- --run src/app/dates.test.ts`
Expected: FAIL — `daysUntil`/`isoDaysAgo`/`isoDaysFromNow` not exported.

- [ ] **Step 3: Replace the dates file**

```ts
// src/app/dates.ts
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- --run src/app/dates.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/app/dates.ts src/app/dates.test.ts
git commit -m "feat: add daysUntil/isoDaysAgo/isoDaysFromNow date helpers"
```

---

## Task 3: Adapter — normalize raw payloads

**Files:**
- Create: `src/adapters/normalize.ts`
- Test: `src/adapters/normalize.test.ts`
- Delete: `src/adapters/impact.ts`, `src/adapters/rakuten.ts`, `src/adapters/reconcile.ts`, `src/adapters/adapters.test.ts`, `src/adapters/reconcile.test.ts`

- [ ] **Step 1: Delete the old adapter files**

```bash
git rm src/adapters/impact.ts src/adapters/rakuten.ts src/adapters/reconcile.ts \
  src/adapters/adapters.test.ts src/adapters/reconcile.test.ts
```

- [ ] **Step 2: Write the failing test**

```ts
// src/adapters/normalize.test.ts
import { describe, it, expect } from 'vitest'
import { normalizeConnection, normalizePost } from './normalize'

describe('normalize', () => {
  it('maps a raw connection payload to canonical fields', () => {
    const c = normalizeConnection({
      id: 'c1', account_id: 'a1', channel: 'TIKTOK', active: true, invalid: false,
      connected: true, token_expires_at: '2026-07-01', last_synced_at: '2026-06-01',
      service_error_code: null, refresh_failures: 0, refresh_attempts: 8,
    })
    expect(c.accountId).toBe('a1')
    expect(c.tokenExpiresAt).toBe('2026-07-01')
    expect(c.lastConnectionSyncedAt).toBe('2026-06-01')
    expect(c.refreshAttempts).toBe(8)
  })

  it('maps a raw post payload, preserving null analytics', () => {
    const p = normalizePost({
      id: 'p1', account_id: 'a1', channel: 'TIKTOK', posted_at: '2026-06-01',
      ingested_at: '2026-06-01', analytics_updated_at: null, impressions: 0,
      engagement_rate: 0.03, has_media: true, expects_media: true, deleted: false,
    })
    expect(p.postDate).toBe('2026-06-01')
    expect(p.analyticsUpdated).toBeNull()
    expect(p.impressions).toBe(0)
  })
})
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npm run test -- --run src/adapters/normalize.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 4: Create the adapter**

```ts
// src/adapters/normalize.ts
import type { Channel, Connection, Post } from '../domain/types'

// Raw shapes approximate a platform API response (snake_case, loosely shaped).
// Production would have one normalizer per channel; the demo shares a shape.
export interface RawConnection {
  id: string
  account_id: string
  channel: Channel
  active: boolean
  invalid: boolean
  connected: boolean
  token_expires_at: string
  last_synced_at: string
  service_error_code: string | null
  refresh_failures: number
  refresh_attempts: number
}

export interface RawPost {
  id: string
  account_id: string
  channel: Channel
  posted_at: string
  ingested_at: string
  analytics_updated_at: string | null
  impressions: number
  engagement_rate: number
  has_media: boolean
  expects_media: boolean
  deleted: boolean
}

export function normalizeConnection(raw: RawConnection): Connection {
  return {
    id: raw.id,
    accountId: raw.account_id,
    channel: raw.channel,
    active: raw.active,
    invalid: raw.invalid,
    connected: raw.connected,
    tokenExpiresAt: raw.token_expires_at,
    lastConnectionSyncedAt: raw.last_synced_at,
    serviceErrorCode: raw.service_error_code,
    refreshFailures: raw.refresh_failures,
    refreshAttempts: raw.refresh_attempts,
  }
}

export function normalizePost(raw: RawPost): Post {
  return {
    id: raw.id,
    accountId: raw.account_id,
    channel: raw.channel,
    postDate: raw.posted_at,
    ingestionCreatedAt: raw.ingested_at,
    analyticsUpdated: raw.analytics_updated_at,
    impressions: raw.impressions,
    engagementRate: raw.engagement_rate,
    hasMedia: raw.has_media,
    expectsMedia: raw.expects_media,
    deleted: raw.deleted,
  }
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npm run test -- --run src/adapters/normalize.test.ts`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/adapters/normalize.ts src/adapters/normalize.test.ts
git commit -m "feat: raw->canonical normalize adapter; remove migration adapters"
```

---

## Task 4: Silent volume-drop detector

**Files:**
- Create: `src/engine/volume.ts`
- Test: `src/engine/volume.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// src/engine/volume.test.ts
import { describe, it, expect } from 'vitest'
import { volumeDrop } from './volume'
import type { Post } from '../domain/types'
import { isoDaysAgo } from '../app/dates'

function post(id: string, ingestedDaysAgo: number): Post {
  return {
    id, accountId: 'a1', channel: 'TIKTOK',
    postDate: isoDaysAgo(ingestedDaysAgo), ingestionCreatedAt: isoDaysAgo(ingestedDaysAgo),
    analyticsUpdated: isoDaysAgo(ingestedDaysAgo), impressions: 100, engagementRate: 0.03,
    hasMedia: true, expectsMedia: true, deleted: false,
  }
}

// n posts spread across the [from, to) day-ago window.
function spread(prefix: string, n: number, from: number, to: number): Post[] {
  const out: Post[] = []
  for (let i = 0; i < n; i++) out.push(post(`${prefix}${i}`, from + (i % (to - from))))
  return out
}

describe('volumeDrop', () => {
  it('flags a high-cadence account that drops sharply', () => {
    const posts = [...spread('p', 30, 7, 14), ...spread('r', 6, 0, 7)]
    const v = volumeDrop(posts)
    expect(v.prior7).toBe(30)
    expect(v.last7).toBe(6)
    expect(v.drop).toBeCloseTo(0.8, 1)
    expect(v.severity).toBeGreaterThan(0.7)
  })

  it('stays quiet for a steady low-cadence account', () => {
    const posts = [...spread('p', 2, 7, 14), ...spread('r', 2, 0, 7)]
    const v = volumeDrop(posts)
    expect(v.severity).toBe(0)
  })

  it('damps a low-baseline account that drops to zero (no false critical)', () => {
    const posts = spread('p', 2, 7, 14) // 2 prior, 0 recent
    const v = volumeDrop(posts)
    expect(v.drop).toBe(1)
    expect(v.severity).toBeLessThan(0.5)
  })

  it('returns zero severity when there is no baseline', () => {
    const v = volumeDrop(spread('r', 3, 0, 7))
    expect(v.prior7).toBe(0)
    expect(v.severity).toBe(0)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- --run src/engine/volume.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Create the detector**

```ts
// src/engine/volume.ts
import type { Post } from '../domain/types'
import { daysSince } from '../app/dates'

const clamp01 = (x: number) => Math.max(0, Math.min(1, x))

export interface VolumeDrop {
  last7: number
  prior7: number
  drop: number // 0..1 relative drop, last 7d vs prior 7d
  severity: number // 0..1 after small-baseline damping
}

// Grades each account's last-7-day ingestion against its OWN prior-7-day baseline,
// so high-cadence creators are caught sensitively and low-cadence creators don't
// trip false alarms. Severity is damped when the baseline is small.
export function volumeDrop(posts: Post[]): VolumeDrop {
  let last7 = 0
  let prior7 = 0
  for (const p of posts) {
    const age = daysSince(p.ingestionCreatedAt)
    if (age >= 0 && age < 7) last7++
    else if (age >= 7 && age < 14) prior7++
  }
  if (prior7 === 0) return { last7, prior7, drop: 0, severity: 0 }
  const drop = clamp01(1 - last7 / prior7)
  const baselineWeight = clamp01(prior7 / 5) // full weight once baseline >= 5/week
  return { last7, prior7, drop, severity: clamp01(drop) * baselineWeight }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- --run src/engine/volume.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/engine/volume.ts src/engine/volume.test.ts
git commit -m "feat: silent volume-drop detector with small-baseline damping"
```

---

## Task 5: Signal calculators

**Files:**
- Replace: `src/engine/signals.ts`
- Test: `src/engine/signals.test.ts` (replace)

- [ ] **Step 1: Replace the signals test**

```ts
// src/engine/signals.test.ts
import { describe, it, expect } from 'vitest'
import {
  connectionHealthSignal, dataFreshnessSignal, ingestionDegradationSignal,
  engagementAnomaliesSignal, apiQuotaSignal, platformIssuesSignal, dataQualitySignal,
  computeAccountSignals,
} from './signals'
import type { Connection, Post, DiscoveryCursor, QuotaUsage, CreatorAccount } from '../domain/types'
import { isoDaysAgo, isoDaysFromNow } from '../app/dates'

function conn(over: Partial<Connection> = {}): Connection {
  return {
    id: 'c1', accountId: 'a1', channel: 'TIKTOK', active: true, invalid: false,
    connected: true, tokenExpiresAt: isoDaysFromNow(45), lastConnectionSyncedAt: isoDaysAgo(0),
    serviceErrorCode: null, refreshFailures: 0, refreshAttempts: 10, ...over,
  }
}
function post(over: Partial<Post> = {}): Post {
  return {
    id: 'p1', accountId: 'a1', channel: 'TIKTOK', postDate: isoDaysAgo(1),
    ingestionCreatedAt: isoDaysAgo(1), analyticsUpdated: isoDaysAgo(1), impressions: 100,
    engagementRate: 0.04, hasMedia: true, expectsMedia: true, deleted: false, ...over,
  }
}
const account: CreatorAccount = {
  id: 'a1', handle: '@a', displayName: 'A', owner: 'X', ownerEmail: 'x@rakuten.com',
  connected: true, followers: 1000,
}

describe('connectionHealthSignal', () => {
  it('is ~0 for healthy connections', () => {
    expect(connectionHealthSignal([conn()]).severity).toBeLessThan(0.1)
  })
  it('flags an expired token', () => {
    const s = connectionHealthSignal([conn({ tokenExpiresAt: isoDaysAgo(2), invalid: true, active: false })])
    expect(s.severity).toBeGreaterThan(0.5)
    expect(s.detail).toMatch(/expired/i)
  })
  it('flags tokens expiring within 7 days', () => {
    const s = connectionHealthSignal([conn({ tokenExpiresAt: isoDaysFromNow(3) })])
    expect(s.severity).toBeGreaterThan(0)
  })
})

describe('dataFreshnessSignal', () => {
  it('flags a stale sync', () => {
    const s = dataFreshnessSignal([conn({ lastConnectionSyncedAt: isoDaysAgo(9) })], [post()], [])
    expect(s.severity).toBeGreaterThan(0.3)
    expect(s.detail).toMatch(/sync/i)
  })
})

describe('ingestionDegradationSignal', () => {
  it('flags connected-but-zero-posts as high severity', () => {
    const priorWeek = Array.from({ length: 6 }, (_, i) => post({ id: `o${i}`, ingestionCreatedAt: isoDaysAgo(8 + (i % 6)) }))
    const s = ingestionDegradationSignal([conn({ connected: true })], priorWeek, [])
    expect(s.severity).toBeGreaterThan(0.8)
    expect(s.detail).toMatch(/0 posts/i)
  })
  it('flags incomplete discovery cursors', () => {
    const cursor: DiscoveryCursor = { connectionId: 'c1', lastRun: isoDaysAgo(1), complete: false }
    const s = ingestionDegradationSignal([conn()], [post(), post({ id: 'p2', ingestionCreatedAt: isoDaysAgo(9) })], [cursor])
    expect(s.severity).toBeGreaterThanOrEqual(0.5)
  })
})

describe('engagementAnomaliesSignal', () => {
  it('flags recent zero-impression posts', () => {
    const s = engagementAnomaliesSignal([post({ impressions: 0, postDate: isoDaysAgo(1) })])
    expect(s.severity).toBeGreaterThan(0)
    expect(s.detail).toMatch(/0 impressions/i)
  })
})

describe('apiQuotaSignal', () => {
  it('flags quota exhaustion', () => {
    const q: QuotaUsage = { channel: 'TIKTOK', day: isoDaysAgo(0), used: 1000, limit: 1000 }
    const s = apiQuotaSignal([q])
    expect(s.severity).toBeGreaterThan(0.8)
    expect(s.detail).toMatch(/exhausted/i)
  })
})

describe('platformIssuesSignal', () => {
  it('flags connections returning service errors', () => {
    const s = platformIssuesSignal([conn({ serviceErrorCode: 'HTTP_503' })])
    expect(s.severity).toBeGreaterThan(0)
  })
})

describe('dataQualitySignal', () => {
  it('flags a null follower count', () => {
    const s = dataQualitySignal({ ...account, followers: null }, [post()])
    expect(s.severity).toBeGreaterThan(0)
    expect(s.detail).toMatch(/follower/i)
  })
})

describe('computeAccountSignals', () => {
  it('returns all seven signal kinds', () => {
    const signals = computeAccountSignals(account, [conn()], [post()], [], [])
    expect(signals.map((s) => s.kind).sort()).toEqual(
      ['apiQuota', 'connectionHealth', 'dataFreshness', 'dataQuality', 'engagementAnomalies', 'ingestionDegradation', 'platformIssues'].sort(),
    )
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- --run src/engine/signals.test.ts`
Expected: FAIL — new exports not present (old file exports `computeSignals`).

- [ ] **Step 3: Replace the signals file**

```ts
// src/engine/signals.ts
import type {
  Connection, Post, DiscoveryCursor, QuotaUsage, CreatorAccount, Signal,
} from '../domain/types'
import { daysSince, daysUntil } from '../app/dates'
import { volumeDrop } from './volume'

const clamp01 = (x: number) => Math.max(0, Math.min(1, x))
const pct = (x: number) => Math.round(x * 100)

const FRESH_SYNC_DAYS = 2 // sync older than this starts to count
const STALE_SYNC_DAYS = 7 // fully stale

export function connectionHealthSignal(conns: Connection[]): Signal {
  if (conns.length === 0) return { kind: 'connectionHealth', severity: 0, detail: 'No connections' }
  const valid = conns.filter((c) => c.active && !c.invalid).length
  const validPct = valid / conns.length
  const expired = conns.filter((c) => daysUntil(c.tokenExpiresAt) < 0)
  const expiringSoon = conns.filter((c) => {
    const d = daysUntil(c.tokenExpiresAt)
    return d >= 0 && d <= 7
  })
  const attempts = conns.reduce((s, c) => s + c.refreshAttempts, 0)
  const failures = conns.reduce((s, c) => s + c.refreshFailures, 0)
  const refreshRate = attempts > 0 ? failures / attempts : 0
  const errored = conns.filter((c) => c.serviceErrorCode)
  const severity = clamp01(
    (1 - validPct) * 0.6 +
      (expired.length / conns.length) * 0.8 +
      (expiringSoon.length / conns.length) * 0.3 +
      refreshRate * 0.4 +
      (errored.length / conns.length) * 0.3,
  )
  let detail = 'Connections healthy'
  if (expired.length) detail = `${expired.length} token(s) expired`
  else if (errored.length) detail = `${errored.length} connection(s) returning ${errored[0].serviceErrorCode}`
  else if (validPct < 1) detail = `${pct(1 - validPct)}% of connections invalid/inactive`
  else if (expiringSoon.length) detail = `${expiringSoon.length} token(s) expiring within 7d`
  else if (refreshRate > 0) detail = `Token refresh failing ${pct(refreshRate)}% of attempts`
  return { kind: 'connectionHealth', severity, detail }
}

export function dataFreshnessSignal(
  conns: Connection[], posts: Post[], cursors: DiscoveryCursor[],
): Signal {
  const syncAges = conns.map((c) => daysSince(c.lastConnectionSyncedAt))
  const worstSync = syncAges.length ? Math.max(...syncAges) : 0
  const recent = posts.filter((p) => daysSince(p.postDate) <= 30 && !p.deleted)
  const ingestLag = recent.length
    ? recent.reduce((s, p) => s + (daysSince(p.postDate) - daysSince(p.ingestionCreatedAt)), 0) / recent.length
    : 0
  const withAnalytics = recent.filter((p) => p.analyticsUpdated)
  const analyticsLag = withAnalytics.length
    ? withAnalytics.reduce((s, p) => s + (daysSince(p.postDate) - daysSince(p.analyticsUpdated as string)), 0) / withAnalytics.length
    : 0
  const cursorAges = cursors.map((c) => daysSince(c.lastRun))
  const worstCursor = cursorAges.length ? Math.max(...cursorAges) : 0
  const severity = clamp01(
    clamp01((worstSync - FRESH_SYNC_DAYS) / (STALE_SYNC_DAYS - FRESH_SYNC_DAYS)) * 0.4 +
      clamp01(ingestLag / 3) * 0.25 +
      clamp01((worstCursor - 1) / 6) * 0.2 +
      clamp01(analyticsLag / 4) * 0.15,
  )
  let detail = 'Data fresh'
  if (worstSync >= STALE_SYNC_DAYS) detail = `No sync in ${worstSync}d`
  else if (ingestLag >= 2) detail = `Ingestion lag ${ingestLag.toFixed(1)}d behind post time`
  else if (worstCursor >= 3) detail = `Discovery cursor last ran ${worstCursor}d ago`
  else if (analyticsLag >= 3) detail = `Analytics ${analyticsLag.toFixed(1)}d behind`
  return { kind: 'dataFreshness', severity, detail }
}

export function ingestionDegradationSignal(
  conns: Connection[], posts: Post[], cursors: DiscoveryCursor[],
): Signal {
  const v = volumeDrop(posts)
  const connected = conns.some((c) => c.connected)
  const incomplete = cursors.filter((c) => !c.complete)
  let severity = v.severity
  let detail = v.drop > 0.1
    ? `Post volume down ${pct(v.drop)}% vs last week (${v.last7} vs ${v.prior7})`
    : 'Ingestion steady'
  if (connected && v.prior7 >= 3 && v.last7 === 0) {
    severity = Math.max(severity, 0.9)
    detail = `Connected but 0 posts ingested in 7d (was ${v.prior7})`
  }
  if (incomplete.length) {
    severity = Math.max(severity, 0.5)
    if (v.drop <= 0.1) detail = `${incomplete.length} discovery cursor(s) incomplete`
  }
  return { kind: 'ingestionDegradation', severity: clamp01(severity), detail }
}

export function engagementAnomaliesSignal(posts: Post[]): Signal {
  const recent = posts.filter((p) => daysSince(p.postDate) <= 7 && !p.deleted)
  const older = posts.filter((p) => {
    const d = daysSince(p.postDate)
    return d > 7 && d <= 21 && !p.deleted
  })
  const meanRecent = recent.length ? recent.reduce((s, p) => s + p.engagementRate, 0) / recent.length : 0
  const meanOlder = older.length ? older.reduce((s, p) => s + p.engagementRate, 0) / older.length : 0
  const engDrop = meanOlder > 0 ? clamp01(1 - meanRecent / meanOlder) : 0
  const zeroImp = recent.filter((p) => p.impressions === 0).length
  const nullAnalytics = recent.filter((p) => p.analyticsUpdated === null).length
  const severity = clamp01(
    clamp01(engDrop - 0.2) * 0.6 +
      (recent.length ? zeroImp / recent.length : 0) * 0.7 +
      (recent.length ? nullAnalytics / recent.length : 0) * 0.4,
  )
  let detail = 'Engagement nominal'
  if (zeroImp) detail = `${zeroImp} recent post(s) with 0 impressions`
  else if (nullAnalytics) detail = `${nullAnalytics} recent post(s) missing analytics`
  else if (engDrop > 0.2) detail = `Engagement down ${pct(engDrop)}% vs prior weeks`
  return { kind: 'engagementAnomalies', severity, detail }
}

export function apiQuotaSignal(quota: QuotaUsage[]): Signal {
  if (quota.length === 0) return { kind: 'apiQuota', severity: 0, detail: 'Quota nominal' }
  const latestByChannel = new Map<string, QuotaUsage>()
  for (const q of quota) {
    const cur = latestByChannel.get(q.channel)
    if (!cur || daysSince(q.day) < daysSince(cur.day)) latestByChannel.set(q.channel, q)
  }
  const usages = [...latestByChannel.values()].map((q) => (q.limit > 0 ? q.used / q.limit : 0))
  const worst = usages.length ? Math.max(...usages) : 0
  const severity = clamp01((worst - 0.7) / 0.3) // ramps from 70%..100%
  let detail = 'Quota nominal'
  if (worst >= 1) detail = `Quota exhausted (${pct(worst)}% of limit)`
  else if (worst >= 0.8) detail = `Quota at ${pct(worst)}% of limit`
  return { kind: 'apiQuota', severity, detail }
}

export function platformIssuesSignal(conns: Connection[]): Signal {
  if (conns.length === 0) return { kind: 'platformIssues', severity: 0, detail: 'No platform issues' }
  const errored = conns.filter((c) => c.serviceErrorCode)
  const severity = clamp01((errored.length / conns.length) * 0.7)
  const detail = errored.length
    ? `${[...new Set(errored.map((c) => c.channel))].join(', ')} returning errors`
    : 'No platform issues'
  return { kind: 'platformIssues', severity, detail }
}

export function dataQualitySignal(account: CreatorAccount, posts: Post[]): Signal {
  const recent = posts.filter((p) => daysSince(p.postDate) <= 30)
  const missingMedia = recent.filter((p) => p.expectsMedia && !p.hasMedia).length
  const deleted = recent.filter((p) => p.deleted).length
  const followersNull = account.followers === null
  const severity = clamp01(
    (followersNull ? 0.4 : 0) +
      (recent.length ? missingMedia / recent.length : 0) * 0.5 +
      (recent.length ? deleted / recent.length : 0) * 0.5,
  )
  let detail = 'Data complete'
  if (followersNull) detail = 'Follower count missing'
  else if (missingMedia) detail = `${missingMedia} post(s) missing expected media`
  else if (deleted) detail = `${deleted} recently soft-deleted record(s)`
  return { kind: 'dataQuality', severity, detail }
}

export function computeAccountSignals(
  account: CreatorAccount,
  conns: Connection[],
  posts: Post[],
  cursors: DiscoveryCursor[],
  quota: QuotaUsage[],
): Signal[] {
  return [
    connectionHealthSignal(conns),
    dataFreshnessSignal(conns, posts, cursors),
    ingestionDegradationSignal(conns, posts, cursors),
    engagementAnomaliesSignal(posts),
    apiQuotaSignal(quota),
    platformIssuesSignal(conns),
    dataQualitySignal(account, posts),
  ]
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- --run src/engine/signals.test.ts`
Expected: PASS (all describe blocks green).

- [ ] **Step 5: Commit**

```bash
git add src/engine/signals.ts src/engine/signals.test.ts
git commit -m "feat: seven social-pipeline signal calculators"
```

---

## Task 6: Scoring + account assessment

**Files:**
- Replace: `src/engine/score.ts`
- Test: `src/engine/score.test.ts` (replace)

- [ ] **Step 1: Replace the score test**

```ts
// src/engine/score.test.ts
import { describe, it, expect } from 'vitest'
import { scoreFromSignals, statusFromScore, rootCause, assessAccount, WEIGHTS } from './score'
import type { Signal, AccountBundle } from '../domain/types'
import { isoDaysAgo, isoDaysFromNow } from '../app/dates'

describe('statusFromScore', () => {
  it('buckets scores into the four statuses', () => {
    expect(statusFromScore(90)).toBe('healthy')
    expect(statusFromScore(70)).toBe('watch')
    expect(statusFromScore(50)).toBe('at-risk')
    expect(statusFromScore(20)).toBe('critical')
  })
})

describe('scoreFromSignals', () => {
  it('is 100 when every signal is clean', () => {
    const signals: Signal[] = Object.keys(WEIGHTS).map((kind) => ({
      kind: kind as Signal['kind'], severity: 0, detail: '',
    }))
    expect(scoreFromSignals(signals).score).toBe(100)
  })
  it('subtracts weighted severity', () => {
    const signals: Signal[] = [{ kind: 'ingestionDegradation', severity: 1, detail: '' }]
    expect(scoreFromSignals(signals).score).toBe(100 - WEIGHTS.ingestionDegradation)
  })
})

describe('rootCause', () => {
  it('picks the highest-severity signal above the floor', () => {
    const signals: Signal[] = [
      { kind: 'dataQuality', severity: 0.2, detail: 'a' },
      { kind: 'connectionHealth', severity: 0.7, detail: 'b' },
    ]
    expect(rootCause(signals)?.kind).toBe('connectionHealth')
  })
  it('returns null when nothing is above the floor', () => {
    expect(rootCause([{ kind: 'dataQuality', severity: 0.05, detail: '' }])).toBeNull()
  })
})

describe('assessAccount', () => {
  it('produces a health score and diagnosis for a bundle', () => {
    const bundle: AccountBundle = {
      account: { id: 'a1', handle: '@a', displayName: 'A', owner: 'X', ownerEmail: 'x@rakuten.com', connected: true, followers: 1000 },
      connections: [{
        id: 'c1', accountId: 'a1', channel: 'TIKTOK', active: true, invalid: false, connected: true,
        tokenExpiresAt: isoDaysFromNow(45), lastConnectionSyncedAt: isoDaysAgo(0), serviceErrorCode: null,
        refreshFailures: 0, refreshAttempts: 10,
      }],
      posts: [],
      cursors: [],
      quota: [],
    }
    const a = assessAccount(bundle)
    expect(a.health.score).toBeGreaterThan(80)
    expect(a.diagnosis.signals).toHaveLength(7)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- --run src/engine/score.test.ts`
Expected: FAIL — old `score.ts` references removed `recommend`/`computeSignals` signatures.

- [ ] **Step 3: Replace the score file**

```ts
// src/engine/score.ts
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- --run src/engine/score.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/engine/score.ts src/engine/score.test.ts
git commit -m "feat: account health scoring with social-pipeline signal weights"
```

---

## Task 7: Channel rollup

**Files:**
- Create: `src/engine/channel.ts`
- Test: `src/engine/channel.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// src/engine/channel.test.ts
import { describe, it, expect } from 'vitest'
import { assessChannel } from './channel'
import type { Connection, QuotaUsage, AccountAssessment } from '../domain/types'
import { isoDaysAgo, isoDaysFromNow } from '../app/dates'

function conn(over: Partial<Connection> = {}): Connection {
  return {
    id: 'c1', accountId: 'a1', channel: 'TIKTOK', active: true, invalid: false, connected: true,
    tokenExpiresAt: isoDaysFromNow(45), lastConnectionSyncedAt: isoDaysAgo(0), serviceErrorCode: null,
    refreshFailures: 0, refreshAttempts: 10, ...over,
  }
}

describe('assessChannel', () => {
  it('is healthy when all connections are valid', () => {
    const c = assessChannel('TIKTOK', [conn(), conn({ id: 'c2', accountId: 'a2' })], [], [])
    expect(c.validPct).toBe(1)
    expect(c.health.status).toBe('healthy')
    expect(c.connectionCount).toBe(2)
  })

  it('tallies error-code distribution and validity', () => {
    const conns = [
      conn({ id: 'c1', serviceErrorCode: 'HTTP_503', invalid: true, active: false }),
      conn({ id: 'c2', accountId: 'a2', serviceErrorCode: 'HTTP_503' }),
      conn({ id: 'c3', accountId: 'a3' }),
    ]
    const c = assessChannel('TIKTOK', conns, [], [])
    expect(c.errorCodes['HTTP_503']).toBe(2)
    expect(c.validPct).toBeCloseTo(2 / 3, 5)
    expect(c.health.score).toBeLessThan(85)
  })

  it('lists unhealthy accounts connected on the channel', () => {
    const conns = [conn({ id: 'c1', accountId: 'a1' }), conn({ id: 'c2', accountId: 'a2' })]
    const assessed = [
      { account: { id: 'a1' }, health: { status: 'critical' } },
      { account: { id: 'a2' }, health: { status: 'healthy' } },
    ] as unknown as AccountAssessment[]
    const c = assessChannel('TIKTOK', conns, [], assessed)
    expect(c.accountIds).toEqual(['a1'])
  })

  it('reports latest quota usage percentage', () => {
    const quota: QuotaUsage[] = [
      { channel: 'TIKTOK', day: isoDaysAgo(1), used: 500, limit: 1000 },
      { channel: 'TIKTOK', day: isoDaysAgo(0), used: 950, limit: 1000 },
    ]
    const c = assessChannel('TIKTOK', [conn()], quota, [])
    expect(c.quotaUsedPct).toBeCloseTo(0.95, 5)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- --run src/engine/channel.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Create the channel rollup**

```ts
// src/engine/channel.ts
import type {
  Channel, Connection, QuotaUsage, AccountAssessment, ChannelAssessment, Signal, Diagnosis,
} from '../domain/types'
import { daysSince } from '../app/dates'
import { connectionHealthSignal, apiQuotaSignal, platformIssuesSignal } from './signals'
import { scoreFromSignals, rootCause } from './score'

export function assessChannel(
  channel: Channel,
  allConnections: Connection[],
  allQuota: QuotaUsage[],
  accounts: AccountAssessment[],
): ChannelAssessment {
  const conns = allConnections.filter((c) => c.channel === channel)
  const valid = conns.filter((c) => c.active && !c.invalid).length
  const validPct = conns.length ? valid / conns.length : 1

  const attempts = conns.reduce((s, c) => s + c.refreshAttempts, 0)
  const failures = conns.reduce((s, c) => s + c.refreshFailures, 0)
  const refreshFailureRate = attempts > 0 ? failures / attempts : 0

  const errored = conns.filter((c) => c.serviceErrorCode)
  const errorRate = conns.length ? errored.length / conns.length : 0
  const errorCodes: Record<string, number> = {}
  for (const c of errored) {
    const code = c.serviceErrorCode as string
    errorCodes[code] = (errorCodes[code] ?? 0) + 1
  }

  const chQuota = allQuota.filter((q) => q.channel === channel)
  const latest = chQuota.length
    ? chQuota.reduce((a, b) => (daysSince(b.day) < daysSince(a.day) ? b : a))
    : null
  const quotaUsedPct = latest && latest.limit > 0 ? latest.used / latest.limit : 0

  const signals: Signal[] = [
    connectionHealthSignal(conns),
    apiQuotaSignal(chQuota),
    platformIssuesSignal(conns),
  ]
  const { score, status } = scoreFromSignals(signals)
  const diagnosis: Diagnosis = { signals, rootCause: rootCause(signals) }

  const onChannel = new Set(conns.map((c) => c.accountId))
  const accountIds = accounts
    .filter((a) => onChannel.has(a.account.id) && a.health.status !== 'healthy')
    .map((a) => a.account.id)

  return {
    channel,
    connectionCount: conns.length,
    validPct,
    refreshFailureRate,
    errorRate,
    quotaUsedPct,
    errorCodes,
    diagnosis,
    health: { score, status },
    accountIds,
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- --run src/engine/channel.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/engine/channel.ts src/engine/channel.test.ts
git commit -m "feat: per-channel health rollup"
```

---

## Task 8: Scenarios + generator

**Files:**
- Replace: `src/sim/scenarios.ts`, `src/sim/generator.ts`
- Test: `src/sim/scenarios.test.ts` (replace), `src/sim/generator.test.ts` (replace)

- [ ] **Step 1: Replace the scenarios file**

```ts
// src/sim/scenarios.ts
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
```

- [ ] **Step 2: Replace the scenarios test**

```ts
// src/sim/scenarios.test.ts
import { describe, it, expect } from 'vitest'
import { SCENARIOS } from './scenarios'

describe('scenarios', () => {
  it('includes healthy plus nine failure modes', () => {
    expect(SCENARIOS[0]).toBe('healthy')
    expect(SCENARIOS).toHaveLength(10)
  })
})
```

- [ ] **Step 3: Run scenarios test to verify it passes**

Run: `npm run test -- --run src/sim/scenarios.test.ts`
Expected: PASS.

- [ ] **Step 4: Replace the generator test**

```ts
// src/sim/generator.test.ts
import { describe, it, expect } from 'vitest'
import { generateAccount, generatePortfolio } from './generator'
import { assessAccount } from '../engine/score'
import { daysUntil, daysSince } from '../app/dates'

describe('generateAccount', () => {
  it('is deterministic for a given index+seed', () => {
    const a = generateAccount(3, 'healthy', 1)
    const b = generateAccount(3, 'healthy', 1)
    expect(a).toEqual(b)
  })

  it('produces a healthy account with valid connections', () => {
    const a = generateAccount(0, 'healthy', 7)
    expect(a.connections.length).toBeGreaterThan(0)
    expect(a.connections.every((c) => c.active && !c.invalid)).toBe(true)
    expect(assessAccount(a).health.status).toBe('healthy')
  })

  it('token-expired scenario produces an expired token and unhealthy score', () => {
    const a = generateAccount(1, 'token-expired', 7)
    expect(a.connections.some((c) => daysUntil(c.tokenExpiresAt) < 0)).toBe(true)
    expect(assessAccount(a).health.status).not.toBe('healthy')
  })

  it('stale-sync scenario produces a sync older than 7 days', () => {
    const a = generateAccount(2, 'stale-sync', 7)
    expect(a.connections.some((c) => daysSince(c.lastConnectionSyncedAt) >= 7)).toBe(true)
  })

  it('missing-followers scenario nulls the follower count', () => {
    const a = generateAccount(3, 'missing-followers', 7)
    expect(a.account.followers).toBeNull()
  })

  it('gives each account an owner email derived from the owner name', () => {
    const a = generateAccount(0, 'healthy', 7)
    expect(a.account.ownerEmail).toMatch(/@rakuten\.com$/)
  })
})

describe('generatePortfolio', () => {
  it('returns the requested count', () => {
    expect(generatePortfolio(12, 99)).toHaveLength(12)
  })

  it('keeps a healthy majority but surfaces several unhealthy accounts', () => {
    const port = generatePortfolio(40, 7)
    const assessed = port.map(assessAccount)
    const unhealthy = assessed.filter((a) => a.health.status !== 'healthy')
    expect(unhealthy.length).toBeGreaterThan(3)
    expect(unhealthy.length).toBeLessThan(port.length)
  })
})
```

- [ ] **Step 5: Run generator test to verify it fails**

Run: `npm run test -- --run src/sim/generator.test.ts`
Expected: FAIL — generator still produces the migration shape.

- [ ] **Step 6: Replace the generator**

```ts
// src/sim/generator.ts
import type {
  AccountBundle, Channel, Connection, Post, DiscoveryCursor, QuotaUsage, CreatorAccount,
} from '../domain/types'
import { CHANNELS } from '../domain/types'
import { isoDaysAgo, isoDaysFromNow } from '../app/dates'
import { makeRng } from './rng'
import { normalizeConnection, normalizePost } from '../adapters/normalize'
import type { RawConnection, RawPost } from '../adapters/normalize'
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

export function generateAccount(index: number, scenario: ScenarioId, seed: number): AccountBundle {
  const id = `acct-${index}`
  const rng = makeRng(seed * 1000 + index)
  const owner = OWNERS[index % OWNERS.length]
  const channels = channelsFor(index)

  const account: CreatorAccount = {
    id,
    handle: `@${HANDLES[index % HANDLES.length]}${Math.floor(index / HANDLES.length) + 1}`,
    displayName: HANDLES[index % HANDLES.length].replace(/^\w/, (m) => m.toUpperCase()),
    owner,
    ownerEmail: ownerEmail(owner),
    connected: true,
    followers: scenario === 'missing-followers' ? null : 1000 + Math.floor(rng() * 900000),
  }

  // --- Connections (one per channel) ---
  const connections: Connection[] = channels.map((channel, ci) => {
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
    return normalizeConnection(raw)
  })

  const primaryChannel = channels[0]

  // --- Posts (trailing 21 days) ---
  // baseCadence = posts per week the account normally produces.
  const baseCadence = 3 + Math.floor(rng() * 18) // 3..20 / week
  const posts: Post[] = []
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
      if (recent) {
        if (scenario === 'zero-impressions') {
          raw.impressions = 0
          raw.analytics_updated_at = null
        } else if (scenario === 'soft-delete-surge' && k % 2 === 0) {
          raw.deleted = true
        } else if (scenario === 'missing-followers' && k % 3 === 0) {
          raw.has_media = false
        }
      }
      posts.push(normalizePost(raw))
    }
  }
  // weeks 2 and 1 (prior) at baseline; week 0 (recent) reduced for the drop scenario.
  emitPostsForWindow(2, baseCadence)
  emitPostsForWindow(1, baseCadence)
  const recentCount = scenario === 'silent-volume-drop' ? 0 : baseCadence
  emitPostsForWindow(0, recentCount)

  // --- Discovery cursors (one per connection) ---
  const cursors: DiscoveryCursor[] = connections.map((c, ci) => ({
    connectionId: c.id,
    lastRun: scenario === 'stale-sync' && ci === 0 ? isoDaysAgo(9) : isoDaysAgo(Math.floor(rng() * 2)),
    complete: !(scenario === 'incomplete-cursor' && ci === 0),
  }))

  // --- Quota (trailing 14 days for each channel the account uses) ---
  const quota: QuotaUsage[] = []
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

export function generatePortfolio(count: number, seed: number): AccountBundle[] {
  const out: AccountBundle[] = []
  for (let i = 0; i < count; i++) {
    // ~60% healthy; the rest cycle through the nine failure modes deterministically.
    const scenario: ScenarioId =
      i % 5 < 2 ? SCENARIOS[1 + (i % (SCENARIOS.length - 1))] : 'healthy'
    out.push(generateAccount(i, scenario, seed))
  }
  return out
}
```

- [ ] **Step 7: Run generator test to verify it passes**

Run: `npm run test -- --run src/sim/generator.test.ts`
Expected: PASS. If "healthy majority" assertion is off, it is because the `i % 5 < 2` cadence already yields ~40% unhealthy — the assertions only require `>3` and `< count`, which holds for count=40.

- [ ] **Step 8: Commit**

```bash
git add src/sim/scenarios.ts src/sim/scenarios.test.ts src/sim/generator.ts src/sim/generator.test.ts
git commit -m "feat: synthetic generator for accounts/connections/posts/cursors/quota"
```

---

## Task 9: Pipeline + store

**Files:**
- Replace: `src/app/pipeline.ts`, `src/app/store.tsx`
- Delete: `src/app/workflow.tsx`
- Test: `src/app/pipeline.test.ts` (replace), `src/app/store.test.tsx` (replace)

- [ ] **Step 1: Delete the workflow provider**

```bash
git rm src/app/workflow.tsx
```

- [ ] **Step 2: Replace the pipeline test**

```ts
// src/app/pipeline.test.ts
import { describe, it, expect } from 'vitest'
import { assessPortfolio, assessAllChannels, sortByHealth, hasExpiringToken, isStale } from './pipeline'
import { generatePortfolio } from '../sim/generator'
import { CHANNELS } from '../domain/types'

describe('pipeline', () => {
  it('assesses every account', () => {
    const sim = generatePortfolio(10, 7)
    expect(assessPortfolio(sim)).toHaveLength(10)
  })

  it('assesses one rollup per channel', () => {
    const sim = generatePortfolio(20, 7)
    const accounts = assessPortfolio(sim)
    const channels = assessAllChannels(sim, accounts)
    expect(channels.map((c) => c.channel).sort()).toEqual([...CHANNELS].sort())
  })

  it('sortByHealth puts the lowest score first', () => {
    const sim = generatePortfolio(20, 7)
    const sorted = sortByHealth(assessPortfolio(sim))
    for (let i = 1; i < sorted.length; i++) {
      expect(sorted[i].health.score).toBeGreaterThanOrEqual(sorted[i - 1].health.score)
    }
  })

  it('hasExpiringToken and isStale are booleans', () => {
    const a = assessPortfolio(generatePortfolio(5, 7))[0]
    expect(typeof hasExpiringToken(a)).toBe('boolean')
    expect(typeof isStale(a)).toBe('boolean')
  })
})
```

- [ ] **Step 3: Run pipeline test to verify it fails**

Run: `npm run test -- --run src/app/pipeline.test.ts`
Expected: FAIL — new exports not present.

- [ ] **Step 4: Replace the pipeline**

```ts
// src/app/pipeline.ts
import type { AccountAssessment, ChannelAssessment, AccountBundle } from '../domain/types'
import { CHANNELS } from '../domain/types'
import { assessAccount } from '../engine/score'
import { assessChannel } from '../engine/channel'
import { daysUntil, daysSince } from './dates'

export function assessPortfolio(sim: AccountBundle[]): AccountAssessment[] {
  return sim.map(assessAccount)
}

export function assessAllChannels(
  sim: AccountBundle[], accounts: AccountAssessment[],
): ChannelAssessment[] {
  const conns = sim.flatMap((a) => a.connections)
  const quota = sim.flatMap((a) => a.quota)
  return CHANNELS.map((ch) => assessChannel(ch, conns, quota, accounts))
}

export function sortByHealth(xs: AccountAssessment[]): AccountAssessment[] {
  return [...xs].sort((a, b) => a.health.score - b.health.score)
}

export function hasExpiringToken(a: AccountAssessment): boolean {
  return a.connections.some((c) => {
    const d = daysUntil(c.tokenExpiresAt)
    return d >= 0 && d <= 7
  })
}

export function isStale(a: AccountAssessment): boolean {
  return a.connections.some((c) => daysSince(c.lastConnectionSyncedAt) >= 7)
}
```

- [ ] **Step 5: Run pipeline test to verify it passes**

Run: `npm run test -- --run src/app/pipeline.test.ts`
Expected: PASS.

- [ ] **Step 6: Replace the store test**

```tsx
// src/app/store.test.tsx
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { DashboardProvider, useDashboard } from './store'

function Probe() {
  const { accounts, channels } = useDashboard()
  return (
    <div>
      <span data-testid="accounts">{accounts.length}</span>
      <span data-testid="channels">{channels.length}</span>
    </div>
  )
}

describe('DashboardProvider', () => {
  it('exposes assessed accounts and channels', () => {
    render(
      <DashboardProvider seed={7} count={12}>
        <Probe />
      </DashboardProvider>,
    )
    expect(screen.getByTestId('accounts').textContent).toBe('12')
    expect(screen.getByTestId('channels').textContent).toBe('4')
  })
})
```

- [ ] **Step 7: Run store test to verify it fails**

Run: `npm run test -- --run src/app/store.test.tsx`
Expected: FAIL — store still exposes the migration shape.

- [ ] **Step 8: Replace the store**

```tsx
// src/app/store.tsx
import { createContext, useContext, useMemo } from 'react'
import type { ReactNode } from 'react'
import type { AccountAssessment, ChannelAssessment } from '../domain/types'
import { generatePortfolio } from '../sim/generator'
import type { AccountBundle } from '../domain/types'
import { assessPortfolio, assessAllChannels } from './pipeline'

interface DashboardState {
  accounts: AccountAssessment[]
  channels: ChannelAssessment[]
}

const Ctx = createContext<DashboardState | null>(null)

export function DashboardProvider({
  children, seed = 7, count = 40,
}: { children: ReactNode; seed?: number; count?: number }) {
  const sim = useMemo<AccountBundle[]>(() => generatePortfolio(count, seed), [count, seed])
  const accounts = useMemo(() => assessPortfolio(sim), [sim])
  const channels = useMemo(() => assessAllChannels(sim, accounts), [sim, accounts])
  return <Ctx.Provider value={{ accounts, channels }}>{children}</Ctx.Provider>
}

export function useDashboard(): DashboardState {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useDashboard must be used within DashboardProvider')
  return ctx
}

export function useAccount(id: string | undefined): AccountAssessment | undefined {
  const { accounts } = useDashboard()
  return accounts.find((a) => a.account.id === id)
}

export function useChannel(channel: string | undefined): ChannelAssessment | undefined {
  const { channels } = useDashboard()
  return channels.find((c) => c.channel === channel)
}
```

- [ ] **Step 9: Run store test to verify it passes**

Run: `npm run test -- --run src/app/store.test.tsx`
Expected: PASS.

- [ ] **Step 10: Commit**

```bash
git add src/app/pipeline.ts src/app/pipeline.test.ts src/app/store.tsx src/app/store.test.tsx
git commit -m "feat: assess accounts + channels in pipeline/store; drop Jira workflow"
```

---

## Task 10: Creator Accounts view (KPI strip, board, queue)

**Files:**
- Create: `src/ui/AccountKpiStrip.tsx`, `src/ui/AccountBoard.tsx`, `src/ui/NeedsAttentionQueue.tsx`, `src/ui/AccountsView.tsx`
- Delete: `src/ui/KpiStrip.tsx`, `src/ui/KpiStrip.test.tsx`, `src/ui/PortfolioBoard.tsx`, `src/ui/PortfolioBoard.test.tsx`, `src/ui/AtRiskQueue.tsx`, `src/ui/DashboardHome.tsx`
- Test: `src/ui/AccountBoard.test.tsx`, `src/ui/AccountKpiStrip.test.tsx`

- [ ] **Step 1: Delete the old account-view files**

```bash
git rm src/ui/KpiStrip.tsx src/ui/KpiStrip.test.tsx src/ui/PortfolioBoard.tsx \
  src/ui/PortfolioBoard.test.tsx src/ui/AtRiskQueue.tsx src/ui/DashboardHome.tsx
```

- [ ] **Step 2: Create the shared status styling + board**

```tsx
// src/ui/AccountBoard.tsx
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useDashboard } from '../app/store'
import { hasExpiringToken, isStale } from '../app/pipeline'
import type { HealthStatus, AccountAssessment } from '../domain/types'

export type AccountFilter = 'all' | 'healthy' | 'attention' | 'expiring' | 'stale'

export const STATUS_COLOR: Record<HealthStatus, string> = {
  healthy: 'bg-emerald-500',
  watch: 'bg-amber-400',
  'at-risk': 'bg-orange-500',
  critical: 'bg-red-600',
}
export const STATUS_LABEL: Record<HealthStatus, string> = {
  healthy: 'Healthy', watch: 'Watch', 'at-risk': 'At risk', critical: 'Critical',
}
export const STATUS_TEXT: Record<HealthStatus, string> = {
  healthy: 'text-emerald-600', watch: 'text-amber-600', 'at-risk': 'text-orange-600', critical: 'text-red-600',
}

function matches(a: AccountAssessment, filter: AccountFilter): boolean {
  switch (filter) {
    case 'healthy': return a.health.status === 'healthy'
    case 'attention': return a.health.status !== 'healthy'
    case 'expiring': return hasExpiringToken(a)
    case 'stale': return isStale(a)
    default: return true
  }
}

export function AccountBoard({ filter = 'all' }: { filter?: AccountFilter }) {
  const { accounts } = useDashboard()
  const [query, setQuery] = useState('')

  const ordered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return accounts
      .filter((a) => matches(a, filter) && (q === '' || a.account.handle.toLowerCase().includes(q) || a.account.displayName.toLowerCase().includes(q)))
      .sort((a, b) => a.health.score - b.health.score)
  }, [accounts, query, filter])

  return (
    <section className="p-4">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          Creator accounts ({ordered.length})
        </h2>
        <input
          type="search"
          aria-label="Search accounts"
          placeholder="Search accounts…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-48 rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-700 focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
        />
      </div>
      {ordered.length === 0 ? (
        <p className="text-sm text-slate-500">No accounts match.</p>
      ) : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-4">
          {ordered.map((a) => (
            <Link
              key={a.account.id}
              to={`/accounts/${a.account.id}`}
              data-testid="account-tile"
              data-score={a.health.score}
              className="group block rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition duration-150 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md"
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
                  <span className={`h-2 w-2 rounded-full ${STATUS_COLOR[a.health.status]}`} />
                  {STATUS_LABEL[a.health.status]}
                </span>
                <span className={`text-lg font-bold tabular-nums ${STATUS_TEXT[a.health.status]}`}>{a.health.score}</span>
              </div>
              <div className="truncate font-semibold text-slate-900">{a.account.handle}</div>
              <div className="mt-1 flex flex-wrap gap-1">
                {[...new Set(a.connections.map((c) => c.channel))].map((ch) => (
                  <span key={ch} className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">{ch}</span>
                ))}
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div className={`h-full rounded-full ${STATUS_COLOR[a.health.status]}`} style={{ width: `${a.health.score}%` }} />
              </div>
              <div className="mt-2 truncate text-xs text-slate-500">{a.diagnosis.rootCause?.detail ?? 'All signals nominal'}</div>
            </Link>
          ))}
        </div>
      )}
    </section>
  )
}
```

- [ ] **Step 3: Write the board test**

```tsx
// src/ui/AccountBoard.test.tsx
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AccountBoard } from './AccountBoard'
import { DashboardProvider } from '../app/store'

function renderBoard(filter: 'all' | 'attention' = 'all') {
  render(
    <DashboardProvider seed={7} count={20}>
      <MemoryRouter>
        <AccountBoard filter={filter} />
      </MemoryRouter>
    </DashboardProvider>,
  )
}

describe('AccountBoard', () => {
  it('renders an account tile per account', () => {
    renderBoard('all')
    expect(screen.getAllByTestId('account-tile')).toHaveLength(20)
  })

  it('orders tiles by ascending health score (worst first)', () => {
    renderBoard('all')
    const scores = screen.getAllByTestId('account-tile').map((el) => Number(el.getAttribute('data-score')))
    const sorted = [...scores].sort((a, b) => a - b)
    expect(scores).toEqual(sorted)
  })

  it('the attention filter hides healthy accounts', () => {
    renderBoard('attention')
    const tiles = screen.getAllByTestId('account-tile')
    expect(tiles.length).toBeGreaterThan(0)
    expect(tiles.length).toBeLessThan(20)
  })
})
```

- [ ] **Step 4: Run the board test**

Run: `npm run test -- --run src/ui/AccountBoard.test.tsx`
Expected: PASS.

- [ ] **Step 5: Create the KPI strip**

```tsx
// src/ui/AccountKpiStrip.tsx
import { useDashboard } from '../app/store'
import { hasExpiringToken, isStale } from '../app/pipeline'
import type { AccountFilter } from './AccountBoard'

export function AccountKpiStrip({
  active, onSelect,
}: { active: AccountFilter; onSelect: (f: AccountFilter) => void }) {
  const { accounts } = useDashboard()
  const total = accounts.length
  const healthy = accounts.filter((a) => a.health.status === 'healthy').length
  const attention = total - healthy
  const expiring = accounts.filter(hasExpiringToken).length
  const stale = accounts.filter(isStale).length

  const kpis: { key: AccountFilter; label: string; value: number; tone: string }[] = [
    { key: 'all', label: 'Creator accounts', value: total, tone: 'text-slate-900' },
    { key: 'healthy', label: 'Healthy', value: healthy, tone: 'text-emerald-600' },
    { key: 'attention', label: 'Needs attention', value: attention, tone: 'text-orange-600' },
    { key: 'expiring', label: 'Tokens expiring ≤7d', value: expiring, tone: expiring > 0 ? 'text-amber-600' : 'text-slate-900' },
    { key: 'stale', label: 'Stale syncs', value: stale, tone: stale > 0 ? 'text-red-600' : 'text-slate-900' },
  ]

  return (
    <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-3 lg:grid-cols-5">
      {kpis.map((k) => (
        <button
          key={k.key}
          type="button"
          data-testid="kpi-card"
          aria-pressed={active === k.key}
          onClick={() => onSelect(k.key)}
          className={`cursor-pointer rounded-lg border bg-white p-4 text-left transition hover:border-brand ${
            active === k.key ? 'border-brand ring-2 ring-brand' : 'border-slate-200'
          }`}
        >
          <div className="text-xs uppercase tracking-wide text-slate-500">{k.label}</div>
          <div className={`mt-1 text-2xl font-bold ${k.tone}`}>{k.value}</div>
        </button>
      ))}
    </div>
  )
}
```

- [ ] **Step 6: Write the KPI strip test**

```tsx
// src/ui/AccountKpiStrip.test.tsx
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { AccountKpiStrip } from './AccountKpiStrip'
import { DashboardProvider } from '../app/store'

describe('AccountKpiStrip', () => {
  it('renders the five KPI cards', () => {
    render(
      <DashboardProvider seed={7} count={20}>
        <AccountKpiStrip active="all" onSelect={() => {}} />
      </DashboardProvider>,
    )
    expect(screen.getAllByTestId('kpi-card')).toHaveLength(5)
    expect(screen.getByText('Creator accounts')).toBeInTheDocument()
    expect(screen.getByText('Tokens expiring ≤7d')).toBeInTheDocument()
  })

  it('calls onSelect with the card filter', () => {
    const onSelect = vi.fn()
    render(
      <DashboardProvider seed={7} count={20}>
        <AccountKpiStrip active="all" onSelect={onSelect} />
      </DashboardProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: /needs attention/i }))
    expect(onSelect).toHaveBeenCalledWith('attention')
  })
})
```

- [ ] **Step 7: Run the KPI strip test**

Run: `npm run test -- --run src/ui/AccountKpiStrip.test.tsx`
Expected: PASS.

- [ ] **Step 8: Create the needs-attention queue**

```tsx
// src/ui/NeedsAttentionQueue.tsx
import { Link } from 'react-router-dom'
import { useDashboard } from '../app/store'
import { sortByHealth } from '../app/pipeline'
import { STATUS_TEXT } from './AccountBoard'

export function NeedsAttentionQueue() {
  const { accounts } = useDashboard()
  const ordered = sortByHealth(accounts).filter((a) => a.health.status !== 'healthy')

  return (
    <section className="p-4">
      <h2 className="mb-2 text-lg font-semibold">Needs attention</h2>
      {ordered.length === 0 && <p className="text-sm text-slate-500">All accounts healthy.</p>}
      <ul className="divide-y divide-slate-100">
        {ordered.map((a) => (
          <li key={a.account.id}>
            <Link to={`/accounts/${a.account.id}`} className="flex w-full justify-between py-2 text-left hover:bg-slate-50">
              <span className="min-w-0">
                <span className="font-medium">{a.account.handle}</span>
                <div className="truncate text-xs text-slate-500">{a.diagnosis.rootCause?.detail ?? ''}</div>
              </span>
              <span className={`font-semibold tabular-nums ${STATUS_TEXT[a.health.status]}`}>{a.health.score}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
```

- [ ] **Step 9: Create the Accounts view**

```tsx
// src/ui/AccountsView.tsx
import { useState } from 'react'
import { AccountKpiStrip } from './AccountKpiStrip'
import { AccountBoard } from './AccountBoard'
import type { AccountFilter } from './AccountBoard'
import { NeedsAttentionQueue } from './NeedsAttentionQueue'

export function AccountsView() {
  const [filter, setFilter] = useState<AccountFilter>('all')
  return (
    <>
      <AccountKpiStrip active={filter} onSelect={(f) => setFilter((cur) => (cur === f ? 'all' : f))} />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <AccountBoard filter={filter} />
        </div>
        <aside className="border-l border-slate-200 bg-white">
          <NeedsAttentionQueue />
        </aside>
      </div>
    </>
  )
}
```

- [ ] **Step 10: Run both UI tests together**

Run: `npm run test -- --run src/ui/AccountBoard.test.tsx src/ui/AccountKpiStrip.test.tsx`
Expected: PASS.

- [ ] **Step 11: Commit**

```bash
git add src/ui/AccountBoard.tsx src/ui/AccountBoard.test.tsx src/ui/AccountKpiStrip.tsx \
  src/ui/AccountKpiStrip.test.tsx src/ui/NeedsAttentionQueue.tsx src/ui/AccountsView.tsx
git commit -m "feat: Creator Accounts view (KPI strip, board, needs-attention queue)"
```

---

## Task 11: Account drilldown

**Files:**
- Create: `src/ui/AccountPage.tsx`
- Delete: `src/ui/RetailerPage.tsx`, `src/ui/RetailerPage.test.tsx`, `src/ui/AccountDrilldown.tsx`, `src/ui/AccountDrilldown.test.tsx`, `src/ui/PlaybookPanel.tsx`, `src/ui/WorkflowControl.tsx`
- Test: `src/ui/AccountPage.test.tsx`

- [ ] **Step 1: Delete the old drilldown/playbook files**

```bash
git rm src/ui/RetailerPage.tsx src/ui/RetailerPage.test.tsx src/ui/AccountDrilldown.tsx \
  src/ui/AccountDrilldown.test.tsx src/ui/PlaybookPanel.tsx src/ui/WorkflowControl.tsx
```

- [ ] **Step 2: Create the account page**

```tsx
// src/ui/AccountPage.tsx
import { Link, useParams } from 'react-router-dom'
import { useAccount } from '../app/store'
import { SIGNAL_LABEL } from '../domain/types'
import { formatDate, daysUntil, daysSince } from '../app/dates'
import { STATUS_COLOR, STATUS_LABEL, STATUS_TEXT } from './AccountBoard'

const sevColor = (s: number) => (s >= 0.66 ? 'bg-red-500' : s >= 0.33 ? 'bg-orange-400' : s >= 0.1 ? 'bg-amber-300' : 'bg-emerald-400')

export function AccountPage() {
  const { id } = useParams()
  const a = useAccount(id)
  if (!a) {
    return (
      <div className="p-6">
        <p className="text-slate-600">Account not found.</p>
        <Link to="/" className="text-brand underline">Back to accounts</Link>
      </div>
    )
  }
  const recentPosts = [...a.posts].sort((p, q) => daysSince(p.postDate) - daysSince(q.postDate)).slice(0, 12)

  return (
    <div className="p-4">
      <Link to="/" className="text-sm text-brand underline">← Creator accounts</Link>
      <div className="mt-2 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">{a.account.handle}</h1>
          <p className="text-sm text-slate-500">
            {a.account.displayName} · {a.account.owner} · {a.account.followers === null ? 'followers unknown' : `${a.account.followers.toLocaleString()} followers`}
          </p>
        </div>
        <div className="text-right">
          <div className={`text-3xl font-bold ${STATUS_TEXT[a.health.status]}`}>{a.health.score}</div>
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
            <span className={`h-2 w-2 rounded-full ${STATUS_COLOR[a.health.status]}`} />
            {STATUS_LABEL[a.health.status]}
          </div>
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-4">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Connections</h2>
          <ul className="divide-y divide-slate-100">
            {a.connections.map((c) => (
              <li key={c.id} className="flex items-center justify-between py-2 text-sm">
                <span className="font-medium text-slate-800">{c.channel}</span>
                <span className="text-xs text-slate-500">
                  {c.invalid || !c.active ? <span className="text-red-600">invalid</span> : 'valid'}
                  {' · '}token {daysUntil(c.tokenExpiresAt) < 0 ? 'expired' : `${daysUntil(c.tokenExpiresAt)}d left`}
                  {' · '}synced {daysSince(c.lastConnectionSyncedAt)}d ago
                  {c.serviceErrorCode ? <span className="text-red-600"> · {c.serviceErrorCode}</span> : null}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-4">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Signals</h2>
          <ul className="space-y-2">
            {a.diagnosis.signals.map((s) => (
              <li key={s.kind} data-testid="signal-row">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-slate-700">{SIGNAL_LABEL[s.kind]}</span>
                  <span className="text-xs text-slate-500">{s.detail}</span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div className={`h-full rounded-full ${sevColor(s.severity)}`} style={{ width: `${Math.round(s.severity * 100)}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="mt-4 rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Recent posts</h2>
        <table className="w-full text-left text-sm">
          <thead className="text-xs uppercase text-slate-400">
            <tr>
              <th className="py-1">Posted</th><th>Channel</th><th>Impr.</th><th>Eng.</th><th>Analytics</th><th>Flags</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {recentPosts.map((p) => (
              <tr key={p.id}>
                <td className="py-1">{formatDate(p.postDate)}</td>
                <td>{p.channel}</td>
                <td className={p.impressions === 0 ? 'text-red-600' : ''}>{p.impressions.toLocaleString()}</td>
                <td>{Math.round(p.engagementRate * 100)}%</td>
                <td>{p.analyticsUpdated ? formatDate(p.analyticsUpdated) : <span className="text-red-600">missing</span>}</td>
                <td className="text-xs text-slate-500">
                  {p.deleted ? 'deleted ' : ''}{p.expectsMedia && !p.hasMedia ? 'no-media' : ''}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  )
}
```

- [ ] **Step 3: Write the account page test**

```tsx
// src/ui/AccountPage.test.tsx
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { AccountPage } from './AccountPage'
import { DashboardProvider } from '../app/store'

function renderAt(path: string) {
  render(
    <DashboardProvider seed={7} count={12}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/accounts/:id" element={<AccountPage />} />
        </Routes>
      </MemoryRouter>
    </DashboardProvider>,
  )
}

describe('AccountPage', () => {
  it('renders all seven signal rows for a known account', () => {
    renderAt('/accounts/acct-0')
    expect(screen.getAllByTestId('signal-row')).toHaveLength(7)
  })

  it('shows a not-found message for an unknown account', () => {
    renderAt('/accounts/nope')
    expect(screen.getByText(/not found/i)).toBeInTheDocument()
  })
})
```

- [ ] **Step 4: Run the account page test**

Run: `npm run test -- --run src/ui/AccountPage.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/ui/AccountPage.tsx src/ui/AccountPage.test.tsx
git commit -m "feat: account drilldown with connections, signals, recent posts"
```

---

## Task 12: Platform Health views

**Files:**
- Create: `src/ui/PlatformsView.tsx`, `src/ui/PlatformPage.tsx`
- Test: `src/ui/PlatformsView.test.tsx`

- [ ] **Step 1: Create the platforms overview**

```tsx
// src/ui/PlatformsView.tsx
import { Link } from 'react-router-dom'
import { useDashboard } from '../app/store'
import { STATUS_COLOR, STATUS_LABEL, STATUS_TEXT } from './AccountBoard'

const pct = (x: number) => `${Math.round(x * 100)}%`

export function PlatformsView() {
  const { channels } = useDashboard()
  return (
    <section className="p-4">
      <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-slate-500">Platform health</h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {channels.map((c) => (
          <Link
            key={c.channel}
            to={`/platforms/${c.channel}`}
            data-testid="platform-tile"
            className="block rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
          >
            <div className="mb-2 flex items-center justify-between">
              <span className="font-semibold text-slate-900">{c.channel}</span>
              <span className={`text-lg font-bold tabular-nums ${STATUS_TEXT[c.health.status]}`}>{c.health.score}</span>
            </div>
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
              <span className={`h-2 w-2 rounded-full ${STATUS_COLOR[c.health.status]}`} />
              {STATUS_LABEL[c.health.status]}
            </div>
            <dl className="mt-3 space-y-1 text-xs text-slate-500">
              <div className="flex justify-between"><dt>Valid connections</dt><dd>{pct(c.validPct)}</dd></div>
              <div className="flex justify-between"><dt>Refresh failures</dt><dd>{pct(c.refreshFailureRate)}</dd></div>
              <div className="flex justify-between"><dt>Error rate</dt><dd>{pct(c.errorRate)}</dd></div>
              <div className="flex justify-between"><dt>Quota used</dt><dd>{pct(c.quotaUsedPct)}</dd></div>
            </dl>
          </Link>
        ))}
      </div>
    </section>
  )
}
```

- [ ] **Step 2: Create the platform drilldown**

```tsx
// src/ui/PlatformPage.tsx
import { Link, useParams } from 'react-router-dom'
import { useChannel, useDashboard } from '../app/store'
import { STATUS_COLOR, STATUS_LABEL, STATUS_TEXT } from './AccountBoard'

const pct = (x: number) => `${Math.round(x * 100)}%`

export function PlatformPage() {
  const { channel } = useParams()
  const c = useChannel(channel)
  const { accounts } = useDashboard()
  if (!c) {
    return (
      <div className="p-6">
        <p className="text-slate-600">Platform not found.</p>
        <Link to="/platforms" className="text-brand underline">Back to platforms</Link>
      </div>
    )
  }
  const affected = accounts.filter((a) => c.accountIds.includes(a.account.id))
  const codes = Object.entries(c.errorCodes)

  return (
    <div className="p-4">
      <Link to="/platforms" className="text-sm text-brand underline">← Platform health</Link>
      <div className="mt-2 flex items-center justify-between">
        <h1 className="text-xl font-bold text-slate-900">{c.channel}</h1>
        <div className="text-right">
          <div className={`text-3xl font-bold ${STATUS_TEXT[c.health.status]}`}>{c.health.score}</div>
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
            <span className={`h-2 w-2 rounded-full ${STATUS_COLOR[c.health.status]}`} />
            {STATUS_LABEL[c.health.status]}
          </div>
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-4">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Connection validity</h2>
          <dl className="space-y-1 text-sm text-slate-600">
            <div className="flex justify-between"><dt>Connections</dt><dd>{c.connectionCount}</dd></div>
            <div className="flex justify-between"><dt>Valid</dt><dd>{pct(c.validPct)}</dd></div>
            <div className="flex justify-between"><dt>Refresh failure rate</dt><dd>{pct(c.refreshFailureRate)}</dd></div>
            <div className="flex justify-between"><dt>Quota used</dt><dd>{pct(c.quotaUsedPct)}</dd></div>
          </dl>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-4">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Service error codes</h2>
          {codes.length === 0 ? (
            <p className="text-sm text-slate-500">No service errors.</p>
          ) : (
            <ul className="space-y-1 text-sm">
              {codes.map(([code, n]) => (
                <li key={code} className="flex justify-between"><span className="font-mono text-slate-700">{code}</span><span className="text-slate-500">{n}</span></li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="mt-4 rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Accounts affected on {c.channel}</h2>
        {affected.length === 0 ? (
          <p className="text-sm text-slate-500">No unhealthy accounts on this platform.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {affected.map((a) => (
              <li key={a.account.id}>
                <Link to={`/accounts/${a.account.id}`} className="flex justify-between py-2 hover:bg-slate-50">
                  <span className="font-medium">{a.account.handle}</span>
                  <span className="text-xs text-slate-500">{a.diagnosis.rootCause?.detail ?? ''}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
```

- [ ] **Step 3: Write the platforms view test**

```tsx
// src/ui/PlatformsView.test.tsx
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { PlatformsView } from './PlatformsView'
import { PlatformPage } from './PlatformPage'
import { DashboardProvider } from '../app/store'

describe('PlatformsView', () => {
  it('renders a tile for each of the four channels', () => {
    render(
      <DashboardProvider seed={7} count={20}>
        <MemoryRouter>
          <PlatformsView />
        </MemoryRouter>
      </DashboardProvider>,
    )
    expect(screen.getAllByTestId('platform-tile')).toHaveLength(4)
    expect(screen.getByText('TIKTOK')).toBeInTheDocument()
  })

  it('PlatformPage shows a not-found message for an unknown channel', () => {
    render(
      <DashboardProvider seed={7} count={20}>
        <MemoryRouter initialEntries={['/platforms/NOPE']}>
          <Routes>
            <Route path="/platforms/:channel" element={<PlatformPage />} />
          </Routes>
        </MemoryRouter>
      </DashboardProvider>,
    )
    expect(screen.getByText(/not found/i)).toBeInTheDocument()
  })
})
```

- [ ] **Step 4: Run the platforms test**

Run: `npm run test -- --run src/ui/PlatformsView.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/ui/PlatformsView.tsx src/ui/PlatformPage.tsx src/ui/PlatformsView.test.tsx
git commit -m "feat: Platform Health view + platform drilldown"
```

---

## Task 13: Wire navigation, routing, methodology copy; clean build

**Files:**
- Replace: `src/ui/Layout.tsx`, `src/App.tsx`, `src/ui/MethodologyModal.tsx`, `src/ui/MethodologyModal.test.tsx`, `src/App.test.tsx`

- [ ] **Step 1: Replace the Layout with nav tabs**

```tsx
// src/ui/Layout.tsx
import { useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { MethodologyModal } from './MethodologyModal'

const tabClass = ({ isActive }: { isActive: boolean }) =>
  `rounded px-3 py-1.5 text-sm font-medium ${isActive ? 'bg-brand text-white' : 'text-slate-700 hover:bg-slate-100'}`

export function Layout() {
  const { logout } = useAuth()
  const [methodologyOpen, setMethodologyOpen] = useState(false)
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="h-1 bg-brand" />
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
        <Link to="/" className="flex items-center gap-3">
          <img src="/rakuten-advertising-logo.svg" alt="Rakuten Advertising" className="h-6 w-auto" />
          <span className="hidden border-l border-slate-300 pl-3 sm:block">
            <span className="block text-sm font-bold text-slate-900">Social Data Health Command Center</span>
            <span className="block text-xs text-slate-500">Social data pipeline · synthetic demo data</span>
          </span>
        </Link>
        <nav className="flex items-center gap-1">
          <NavLink to="/" end className={tabClass}>Creator Accounts</NavLink>
          <NavLink to="/platforms" className={tabClass}>Platform Health</NavLink>
        </nav>
        <div className="flex gap-2">
          <button
            onClick={() => setMethodologyOpen(true)}
            className="rounded border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            How it works
          </button>
          <button
            onClick={logout}
            className="rounded border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Sign out
          </button>
        </div>
      </header>
      <main className="mx-auto max-w-7xl">
        <Outlet />
      </main>
      <MethodologyModal open={methodologyOpen} onClose={() => setMethodologyOpen(false)} />
    </div>
  )
}
```

Note: if the existing `Layout.tsx` header buttons differ (e.g. the sign-out handler name), keep the existing button markup and only add the `<nav>` block and change the title/subtitle. Confirm `MethodologyModal` prop names (`open`/`onClose`) against the current file before saving; match whatever the current modal exports.

- [ ] **Step 2: Replace App routes**

```tsx
// src/App.tsx
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { DashboardProvider } from './app/store'
import { AuthProvider, useAuth } from './auth/useAuth'
import { LoginPage } from './ui/LoginPage'
import { Layout } from './ui/Layout'
import { AccountsView } from './ui/AccountsView'
import { AccountPage } from './ui/AccountPage'
import { PlatformsView } from './ui/PlatformsView'
import { PlatformPage } from './ui/PlatformPage'

function Gate() {
  const { isAuthenticated } = useAuth()
  if (!isAuthenticated) return <LoginPage />
  return (
    <DashboardProvider seed={7} count={48}>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<AccountsView />} />
            <Route path="accounts/:id" element={<AccountPage />} />
            <Route path="platforms" element={<PlatformsView />} />
            <Route path="platforms/:channel" element={<PlatformPage />} />
            <Route path="*" element={<AccountsView />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </DashboardProvider>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <Gate />
    </AuthProvider>
  )
}
```

- [ ] **Step 3: Replace the MethodologyModal**

The current modal is table-driven: `SIGNAL_INFO` is keyed by the OLD signal kinds and the table maps over `WEIGHTS`. Because Task 1 changed `SignalKind` and Task 6 changed `WEIGHTS` keys, the old file will not compile. Replace the whole file — keep the dialog shell, the auto-syncing weight table (it can never drift from the engine), and the status tiers; rekey `SIGNAL_INFO` to the new signals; drop the revenue-at-risk and measurement-artifact sections.

```tsx
// src/ui/MethodologyModal.tsx
import { useEffect } from 'react'
import type { SignalKind } from '../domain/types'
import { SIGNAL_LABEL } from '../domain/types'
import { WEIGHTS } from '../engine/score'

// Presentation copy for each signal. Weights come from the engine (WEIGHTS) so this
// panel can never drift out of sync with how scoring actually works.
const SIGNAL_DETECTS: Record<SignalKind, string> = {
  connectionHealth: 'Invalid/inactive connections, tokens expired or expiring within 7 days, token-refresh failures, and service error codes.',
  dataFreshness: 'Time since last sync, gap between post time and ingestion, analytics lag, and stale discovery cursors.',
  ingestionDegradation: "Silent post-volume drops vs the account's own trailing baseline, incomplete discovery cursors, and connected accounts with no recent posts.",
  engagementAnomalies: 'Sudden engagement-rate drops, recent posts with 0 impressions, and posts missing analytics.',
  apiQuota: 'Daily quota consumption trending toward — or hitting — the limit, causing ingestion gaps.',
  platformIssues: 'Error rate and connection validity by network (Instagram, TikTok, Facebook, YouTube).',
  dataQuality: 'Null follower counts, posts missing expected media, and rising soft-deleted records.',
}

const TIERS: { label: string; range: string; color: string }[] = [
  { label: 'Healthy', range: '85–100', color: 'bg-emerald-500' },
  { label: 'Watch', range: '65–84', color: 'bg-amber-400' },
  { label: 'At-risk', range: '40–64', color: 'bg-orange-500' },
  { label: 'Critical', range: '0–39', color: 'bg-red-600' },
]

export function MethodologyModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  // Sort signals by weight, descending, so the most impactful appear first.
  const signals = (Object.keys(SIGNAL_DETECTS) as SignalKind[]).sort((a, b) => WEIGHTS[b] - WEIGHTS[a])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="How it works"
        className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-xl bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 p-4">
          <h2 className="text-lg font-bold">How it works</h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="rounded p-1 text-2xl leading-none text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            ×
          </button>
        </div>

        <div className="grow space-y-6 overflow-y-auto p-5 text-sm text-slate-700">
          <section>
            <p>
              An early-warning view over our social data pipeline. Every creator account and every social network is
              scored by diagnosing <strong>seven signal categories</strong> independently; the signals roll up into one
              explainable health score. Anything below healthy is ranked worst-first in the needs-attention queue.
              Nothing here is a black box.
            </p>
          </section>

          <section>
            <h3 className="mb-2 font-semibold text-slate-900">The signals</h3>
            <div className="overflow-hidden rounded-lg border border-slate-200">
              <table className="w-full text-left">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="p-2">Signal</th>
                    <th className="p-2">What it detects</th>
                    <th className="p-2 text-right">Weight</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {signals.map((kind) => (
                    <tr key={kind}>
                      <td className="p-2 align-top font-medium text-slate-900">{SIGNAL_LABEL[kind]}</td>
                      <td className="p-2 align-top">{SIGNAL_DETECTS[kind]}</td>
                      <td className="p-2 align-top text-right font-mono">{WEIGHTS[kind]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section>
            <h3 className="mb-2 font-semibold text-slate-900">The health score (0–100)</h3>
            <p className="mb-2">
              Each account starts at <strong>100</strong> (perfectly healthy). Every signal subtracts a penalty equal
              to its severity (0–1) times its weight:
            </p>
            <pre className="overflow-x-auto rounded bg-slate-900 p-3 text-xs text-slate-100">
score = 100 − Σ ( signal.severity × weight )
</pre>
            <p className="mt-2 text-xs text-slate-500">
              The result is clamped to 0–100. The silent volume-drop detector grades each account against its own
              trailing baseline, so high-cadence creators are caught sensitively while low-cadence creators do not
              trip false alarms.
            </p>
          </section>

          <section>
            <h3 className="mb-2 font-semibold text-slate-900">Status tiers</h3>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {TIERS.map((t) => (
                <div key={t.label} className="rounded-lg border border-slate-200 p-2">
                  <div className={`mb-1 h-2 w-full rounded ${t.color}`} />
                  <div className="font-medium text-slate-900">{t.label}</div>
                  <div className="text-xs text-slate-500">score {t.range}</div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
```

- [ ] **Step 4: Update the MethodologyModal test**

Open `src/ui/MethodologyModal.test.tsx`. Replace any assertion that checks migration-specific copy (e.g. "Revenue at risk", "attribution") with assertions on the new copy. Keep the existing render/open mechanism; ensure at least these assertions exist:

```tsx
expect(screen.getByText('Ingestion Degradation')).toBeInTheDocument()
expect(screen.getByText('Connection Health')).toBeInTheDocument()
expect(screen.queryByText(/revenue at risk/i)).toBeNull()
```

- [ ] **Step 5: Rewrite the App smoke test**

```tsx
// src/App.test.tsx
import { describe, it, expect } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import App from './App'

describe('App', () => {
  it('shows the login screen first, then the accounts view after sign-in', () => {
    render(<App />)
    expect(screen.getByText(/Social Data Health Command Center/i)).toBeInTheDocument()
    // The login form prefills the demo email; fill the password and submit.
    fireEvent.change(screen.getByLabelText(/password/i), { target: { value: 'migration2026' } })
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }))
    // Assert on the nav tab (unique) — "Creator accounts" also appears as a KPI label
    // and the board heading, so a fuzzy text match would hit multiple elements.
    expect(screen.getByRole('link', { name: 'Platform Health' })).toBeInTheDocument()
  })
})
```

Note: if `migration2026` is not the current demo password, read `src/auth/auth.ts` and use the exported `DEMO_PASSWORD` value.

- [ ] **Step 6: Run the full suite**

Run: `npm run test -- --run`
Expected: PASS — all tests green. Investigate and fix any failure before continuing (common causes: a leftover import of a deleted file, or a `MethodologyModal` prop mismatch in Layout).

- [ ] **Step 7: Type-check and build**

Run: `npm run build`
Expected: TypeScript compiles with no errors and Vite builds. Fix any dangling references to deleted modules (`workflow`, `recommend`, `baseline`, `reconcile`, `PortfolioBoard`, etc.).

- [ ] **Step 8: Grep for stragglers**

Run: `grep -rn "advertiser\|migration\|dollarsAtRisk\|useWorkflow\|RetailerPage\|PortfolioBoard\|AtRiskQueue" src/ || echo "clean"`
Expected: only intentional references remain (e.g. the demo password constant name, or comments). Remove any real leftover usage.

- [ ] **Step 9: Commit**

```bash
git add -A
git commit -m "feat: nav tabs, routes, methodology copy for social-pipeline monitor"
```

- [ ] **Step 10: Update the README**

Open `README.md`. Replace the migration framing in the title, "Why this exists", "What it does", and "Architecture" sections with the social-pipeline monitoring description (Creator Accounts + Platform Health views, seven signal categories, severity-ranked queue, no recommendations/time machine/dollar framing). Keep the synthetic-data disclaimer and the getting-started commands. Commit:

```bash
git add README.md
git commit -m "docs: README for Social Data Health Command Center"
```

---

## Self-review notes (for the implementer)

- **Spec coverage:** Each of the 7 signal categories maps to a calculator in Task 5; connection/freshness/ingestion/engagement/quota/platform/quality are all present. Channel rollup (Task 7) covers Platform Issues at the network level. Silent-drop detector (Task 4) implements the "own trailing baseline, 7-vs-7, small-baseline damping" requirement. Two views + drilldowns (Tasks 10–12) + routing (Task 13) cover the UI. No recommendations/time-machine/dollars anywhere.
- **Type consistency:** `AccountBundle` is the generator output and `assessAccount` input; `AccountAssessment extends AccountBundle`. `Channel` values are upper-case strings used as route params. `STATUS_COLOR/LABEL/TEXT` are exported once from `AccountBoard.tsx` and reused. Signal `kind` strings match `WEIGHTS` keys exactly.
- **No placeholders:** every code step contains complete code; copy steps that adapt existing files (MethodologyModal, README, Layout buttons) tell the implementer exactly what to keep vs replace.
```

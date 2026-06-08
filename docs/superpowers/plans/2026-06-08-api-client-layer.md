# API Client Layer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Insert a typed, swappable `ApiClient` at the single fake-data seam so the app fetches its data through an async boundary (mock today, HTTP later) with no changes to the UI, scoring engine, or normalization at swap time.

**Architecture:** A new `src/api/` layer defines an `ApiClient` interface with two implementations — `MockApiClient` (serves the existing generator output as raw JSON, with latency) and `HttpApiClient` (`fetch()` against `VITE_API_BASE_URL`). A factory picks the implementation from env. The generator is refactored to emit raw snake_case bundles, with `generatePortfolio` kept as a normalize-wrapper so existing tests stay green. The store becomes async: it fetches raw bundles, normalizes them, scores them client-side, and exposes `{ status, accounts, channels, error, refetch }`.

**Tech Stack:** React 19, TypeScript, Vite, Vitest, @testing-library/react.

**Deviations from spec (intentional, YAGNI):**
- No `listChannels` endpoint. Channel assessments derive client-side from account bundles (connections + quota), so a separate endpoint is redundant until scoring moves server-side. The interface can add it later.
- `getAccount(id)` is implemented and tested as part of the production API surface but not yet wired into the UI (the UI keeps reading the in-memory list via `useAccount`). This is the documented seam for per-account fetching later.

---

### Task 1: Wire types + relocate raw shapes

**Files:**
- Create: `src/api/types.ts`
- Modify: `src/adapters/normalize.ts` (remove local `RawConnection`/`RawPost`, import them instead)
- Test: existing `src/adapters/normalize.test.ts` must still pass

- [ ] **Step 1: Create `src/api/types.ts`**

```typescript
import type { Channel } from '../domain/types'

// Wire/DTO shapes — what the API returns over the network (snake_case, loosely
// shaped, approximating a platform API response). Single source of truth for
// raw shapes; both MockApiClient and HttpApiClient produce/consume these.

export interface RawAccount {
  id: string
  handle: string
  display_name: string
  owner: string
  owner_email: string
  connected: boolean
  followers: number | null
}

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

export interface RawCursor {
  connection_id: string
  last_run: string
  complete: boolean
}

export interface RawQuota {
  channel: Channel
  day: string
  used: number
  limit: number
}

export interface RawAccountBundle {
  account: RawAccount
  connections: RawConnection[]
  posts: RawPost[]
  cursors: RawCursor[]
  quota: RawQuota[]
}

export interface AccountListParams {
  page?: number
  pageSize?: number
}

export interface AccountListResponse {
  data: RawAccountBundle[]
  page: number
  pageSize: number
  total: number
}
```

- [ ] **Step 2: Update `src/adapters/normalize.ts` imports**

Replace the top of the file (the domain import and the local `RawConnection`/`RawPost` interface declarations, lines 1–31) with:

```typescript
import type { Channel, Connection, Post } from '../domain/types'
import type { RawConnection, RawPost } from '../api/types'
```

Delete the two local `export interface RawConnection { ... }` and `export interface RawPost { ... }` blocks. Keep `normalizeConnection` and `normalizePost` exactly as they are. (The `Channel` import stays in case other code imports it transitively; if eslint flags it as unused, remove `Channel` from the import.)

- [ ] **Step 3: Find and fix any other importers of the relocated types**

Run: `grep -rn "RawConnection\|RawPost" src --include=*.ts --include=*.tsx`
Expected importers to update: `src/sim/generator.ts` (imports `RawConnection`, `RawPost` from `../adapters/normalize`). Change its import to:

```typescript
import type { RawConnection, RawPost } from '../api/types'
```

(Generator is refactored further in Task 3; this step only fixes the import path so the build stays green now.)

- [ ] **Step 4: Run the adapter + generator tests**

Run: `npm test -- src/adapters/normalize.test.ts src/sim/generator.test.ts`
Expected: PASS (pure type relocation, no behavior change).

- [ ] **Step 5: Commit**

```bash
git add src/api/types.ts src/adapters/normalize.ts src/sim/generator.ts
git commit -m "refactor: relocate raw wire shapes to src/api/types"
```

---

### Task 2: Whole-bundle normalizers

**Files:**
- Modify: `src/adapters/normalize.ts`
- Test: `src/adapters/normalize.test.ts`

- [ ] **Step 1: Write failing tests**

Add to `src/adapters/normalize.test.ts` (keep existing imports; add the new functions to the import line from `./normalize`):

```typescript
import {
  normalizeAccount, normalizeCursor, normalizeQuota, normalizeBundle,
} from './normalize'
import type { RawAccountBundle } from '../api/types'

describe('normalizeAccount', () => {
  it('maps snake_case to camelCase domain fields', () => {
    const result = normalizeAccount({
      id: 'acct-0', handle: '@x', display_name: 'X', owner: 'A. Rivera',
      owner_email: 'a.rivera@rakuten.com', connected: true, followers: null,
    })
    expect(result).toEqual({
      id: 'acct-0', handle: '@x', displayName: 'X', owner: 'A. Rivera',
      ownerEmail: 'a.rivera@rakuten.com', connected: true, followers: null,
    })
  })
})

describe('normalizeCursor', () => {
  it('maps connection_id and last_run', () => {
    expect(normalizeCursor({ connection_id: 'c1', last_run: '2026-06-01', complete: false }))
      .toEqual({ connectionId: 'c1', lastRun: '2026-06-01', complete: false })
  })
})

describe('normalizeQuota', () => {
  it('passes quota fields through', () => {
    expect(normalizeQuota({ channel: 'TIKTOK', day: '2026-06-01', used: 5, limit: 10 }))
      .toEqual({ channel: 'TIKTOK', day: '2026-06-01', used: 5, limit: 10 })
  })
})

describe('normalizeBundle', () => {
  it('normalizes every collection in the bundle', () => {
    const raw: RawAccountBundle = {
      account: {
        id: 'acct-0', handle: '@x', display_name: 'X', owner: 'A. Rivera',
        owner_email: 'a.rivera@rakuten.com', connected: true, followers: 10,
      },
      connections: [{
        id: 'acct-0-tiktok', account_id: 'acct-0', channel: 'TIKTOK', active: true,
        invalid: false, connected: true, token_expires_at: '2026-07-01',
        last_synced_at: '2026-06-07', service_error_code: null, refresh_failures: 0,
        refresh_attempts: 8,
      }],
      posts: [{
        id: 'acct-0-post-0', account_id: 'acct-0', channel: 'TIKTOK',
        posted_at: '2026-06-05', ingested_at: '2026-06-05', analytics_updated_at: '2026-06-06',
        impressions: 100, engagement_rate: 0.03, has_media: true, expects_media: true,
        deleted: false,
      }],
      cursors: [{ connection_id: 'acct-0-tiktok', last_run: '2026-06-07', complete: true }],
      quota: [{ channel: 'TIKTOK', day: '2026-06-07', used: 3000, limit: 10000 }],
    }
    const bundle = normalizeBundle(raw)
    expect(bundle.account.displayName).toBe('X')
    expect(bundle.connections[0].tokenExpiresAt).toBe('2026-07-01')
    expect(bundle.posts[0].postDate).toBe('2026-06-05')
    expect(bundle.cursors[0].connectionId).toBe('acct-0-tiktok')
    expect(bundle.quota[0].used).toBe(3000)
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- src/adapters/normalize.test.ts`
Expected: FAIL — `normalizeAccount is not a function` (etc.).

- [ ] **Step 3: Implement the normalizers**

In `src/adapters/normalize.ts`, update the domain import to add the new domain types, add the raw-type imports, and append the new functions:

```typescript
import type {
  Channel, Connection, Post, CreatorAccount, DiscoveryCursor, QuotaUsage, AccountBundle,
} from '../domain/types'
import type {
  RawConnection, RawPost, RawAccount, RawCursor, RawQuota, RawAccountBundle,
} from '../api/types'
```

Append after the existing `normalizePost`:

```typescript
export function normalizeAccount(raw: RawAccount): CreatorAccount {
  return {
    id: raw.id,
    handle: raw.handle,
    displayName: raw.display_name,
    owner: raw.owner,
    ownerEmail: raw.owner_email,
    connected: raw.connected,
    followers: raw.followers,
  }
}

export function normalizeCursor(raw: RawCursor): DiscoveryCursor {
  return {
    connectionId: raw.connection_id,
    lastRun: raw.last_run,
    complete: raw.complete,
  }
}

export function normalizeQuota(raw: RawQuota): QuotaUsage {
  return {
    channel: raw.channel,
    day: raw.day,
    used: raw.used,
    limit: raw.limit,
  }
}

export function normalizeBundle(raw: RawAccountBundle): AccountBundle {
  return {
    account: normalizeAccount(raw.account),
    connections: raw.connections.map(normalizeConnection),
    posts: raw.posts.map(normalizePost),
    cursors: raw.cursors.map(normalizeCursor),
    quota: raw.quota.map(normalizeQuota),
  }
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- src/adapters/normalize.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/adapters/normalize.ts src/adapters/normalize.test.ts
git commit -m "feat: add whole-bundle normalizers (account, cursor, quota, bundle)"
```

---

### Task 3: Generator emits raw bundles

**Files:**
- Modify: `src/sim/generator.ts`
- Test: `src/sim/generator.test.ts` (existing tests must stay green; add raw + parity tests)

**Approach:** Rename the body of `generateAccount` into `generateRawAccount` returning `RawAccountBundle` (build account, connections, posts, cursors, quota all as raw snake_case — connections/posts are already built raw internally, just stop normalizing them). Keep `generateAccount`/`generatePortfolio` as thin normalize-wrappers so existing tests are unchanged. Add `generateRawPortfolio`.

- [ ] **Step 1: Write the new raw + parity tests**

Add to `src/sim/generator.test.ts`:

```typescript
import { generateRawAccount, generateRawPortfolio } from './generator'
import { normalizeBundle } from '../adapters/normalize'

describe('generateRawAccount', () => {
  it('returns snake_case raw wire shapes', () => {
    const raw = generateRawAccount(0, 'healthy', 7)
    expect(raw.account).toHaveProperty('display_name')
    expect(raw.account).toHaveProperty('owner_email')
    expect(raw.connections[0]).toHaveProperty('token_expires_at')
    expect(raw.posts[0]).toHaveProperty('posted_at')
    expect(raw.cursors[0]).toHaveProperty('connection_id')
  })

  it('normalizes to exactly what generateAccount returns (parity)', () => {
    expect(normalizeBundle(generateRawAccount(3, 'healthy', 1)))
      .toEqual(generateAccount(3, 'healthy', 1))
  })
})

describe('generateRawPortfolio', () => {
  it('returns the requested count of raw bundles', () => {
    const port = generateRawPortfolio(5, 7)
    expect(port).toHaveLength(5)
    expect(port[0].account).toHaveProperty('owner_email')
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- src/sim/generator.test.ts`
Expected: FAIL — `generateRawAccount is not a function`.

- [ ] **Step 3: Refactor the generator**

In `src/sim/generator.ts`:

Update imports (replace the normalize/raw imports near the top):

```typescript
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
```

Rename `generateAccount` to `generateRawAccount`, change its return type to `RawAccountBundle`, and make these edits inside it:

1. Build the account as raw:

```typescript
  const account: RawAccount = {
    id,
    handle: `@${HANDLES[index % HANDLES.length]}${Math.floor(index / HANDLES.length) + 1}`,
    display_name: HANDLES[index % HANDLES.length].replace(/^\w/, (m) => m.toUpperCase()),
    owner,
    owner_email: ownerEmail(owner),
    connected: true,
    followers: scenario === 'missing-followers' ? null : 1000 + Math.floor(rng() * 900000),
  }
```

2. In the connections `.map`, return `raw` instead of `normalizeConnection(raw)`:

```typescript
  const connections: RawConnection[] = channels.map((channel, ci) => {
    const cid = `${id}-${channel.toLowerCase()}`
    const raw: RawConnection = {
      // ... unchanged field assignments ...
    }
    // ... unchanged scenario block ...
    return raw
  })
```

3. In `emitPostsForWindow`, push `raw` instead of `normalizePost(raw)`:

```typescript
      posts.push(raw)
```

   and change the array declaration to `const posts: RawPost[] = []`.

4. Build cursors as raw (note `c.id` is the raw connection id):

```typescript
  const cursors: RawCursor[] = connections.map((c, ci) => ({
    connection_id: c.id,
    last_run: scenario === 'stale-sync' && ci === 0 ? isoDaysAgo(9) : isoDaysAgo(Math.floor(rng() * 2)),
    complete: !(scenario === 'incomplete-cursor' && ci === 0),
  }))
```

5. Build quota as raw and return a `RawAccountBundle`:

```typescript
  const quota: RawQuota[] = []
  // ... unchanged loop, push { channel, day: isoDaysAgo(d), used, limit } ...

  return { account, connections, posts, cursors, quota }
```

Then add the wrapper functions at the bottom, replacing the old `generatePortfolio`:

```typescript
export function generateAccount(index: number, scenario: ScenarioId, seed: number): AccountBundle {
  return normalizeBundle(generateRawAccount(index, scenario, seed))
}

export function generateRawPortfolio(count: number, seed: number): RawAccountBundle[] {
  const out: RawAccountBundle[] = []
  for (let i = 0; i < count; i++) {
    const scenario: ScenarioId =
      i % 5 < 2 ? SCENARIOS[1 + (i % (SCENARIOS.length - 1))] : 'healthy'
    out.push(generateRawAccount(i, scenario, seed))
  }
  return out
}

export function generatePortfolio(count: number, seed: number): AccountBundle[] {
  return generateRawPortfolio(count, seed).map(normalizeBundle)
}
```

- [ ] **Step 4: Run the full generator test file**

Run: `npm test -- src/sim/generator.test.ts`
Expected: PASS — both the new raw/parity tests and all pre-existing domain-shape tests (the wrappers preserve identical output).

- [ ] **Step 5: Commit**

```bash
git add src/sim/generator.ts src/sim/generator.test.ts
git commit -m "refactor: generator emits raw bundles; generatePortfolio normalizes"
```

---

### Task 4: ApiClient interface + ApiError

**Files:**
- Create: `src/api/client.ts`

- [ ] **Step 1: Create `src/api/client.ts`**

```typescript
import type { AccountListParams, AccountListResponse, RawAccountBundle } from './types'

// The data boundary. MockApiClient (local generator) and HttpApiClient (real
// endpoints) both implement this. Swapping implementations requires no changes
// downstream of this interface.
export interface ApiClient {
  listAccounts(params?: AccountListParams): Promise<AccountListResponse>
  getAccount(id: string): Promise<RawAccountBundle>
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}
```

- [ ] **Step 2: Typecheck**

Run: `npx tsc -b`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/api/client.ts
git commit -m "feat: add ApiClient interface and ApiError"
```

---

### Task 5: MockApiClient

**Files:**
- Create: `src/api/mockClient.ts`
- Test: `src/api/mockClient.test.ts`

- [ ] **Step 1: Write failing tests**

```typescript
import { describe, it, expect } from 'vitest'
import { MockApiClient } from './mockClient'
import { ApiError } from './client'

describe('MockApiClient', () => {
  it('listAccounts returns raw bundles with pagination meta', async () => {
    const client = new MockApiClient({ seed: 7, count: 12, latencyMs: 0 })
    const res = await client.listAccounts()
    expect(res.data).toHaveLength(12)
    expect(res.total).toBe(12)
    expect(res.data[0].account).toHaveProperty('owner_email')
  })

  it('listAccounts honors page and pageSize', async () => {
    const client = new MockApiClient({ seed: 7, count: 12, latencyMs: 0 })
    const res = await client.listAccounts({ page: 2, pageSize: 5 })
    expect(res.data).toHaveLength(5)
    expect(res.page).toBe(2)
    expect(res.pageSize).toBe(5)
    expect(res.total).toBe(12)
  })

  it('getAccount returns the matching raw bundle', async () => {
    const client = new MockApiClient({ seed: 7, count: 12, latencyMs: 0 })
    const res = await client.getAccount('acct-3')
    expect(res.account.id).toBe('acct-3')
  })

  it('getAccount throws ApiError(404) for an unknown id', async () => {
    const client = new MockApiClient({ seed: 7, count: 12, latencyMs: 0 })
    await expect(client.getAccount('acct-999')).rejects.toBeInstanceOf(ApiError)
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- src/api/mockClient.test.ts`
Expected: FAIL — cannot find module `./mockClient`.

- [ ] **Step 3: Implement `src/api/mockClient.ts`**

```typescript
import type { ApiClient } from './client'
import { ApiError } from './client'
import type { AccountListParams, AccountListResponse, RawAccountBundle } from './types'
import { generateRawPortfolio } from '../sim/generator'

export interface MockApiClientOptions {
  seed?: number
  count?: number
  latencyMs?: number
}

// Serves the local synthetic generator as if it were a real API. The raw JSON
// it returns is the same shape a real endpoint will return, so HttpApiClient is
// a drop-in replacement.
export class MockApiClient implements ApiClient {
  private readonly bundles: RawAccountBundle[]
  private readonly latencyMs: number

  constructor(opts: MockApiClientOptions = {}) {
    const { seed = 7, count = 48, latencyMs = 200 } = opts
    this.bundles = generateRawPortfolio(count, seed)
    this.latencyMs = latencyMs
  }

  private delay(): Promise<void> {
    if (this.latencyMs <= 0) return Promise.resolve()
    return new Promise((resolve) => setTimeout(resolve, this.latencyMs))
  }

  async listAccounts(params: AccountListParams = {}): Promise<AccountListResponse> {
    await this.delay()
    const total = this.bundles.length
    const page = params.page ?? 1
    const pageSize = params.pageSize ?? total
    const start = (page - 1) * pageSize
    return {
      data: this.bundles.slice(start, start + pageSize),
      page,
      pageSize,
      total,
    }
  }

  async getAccount(id: string): Promise<RawAccountBundle> {
    await this.delay()
    const found = this.bundles.find((b) => b.account.id === id)
    if (!found) throw new ApiError(404, `account ${id} not found`)
    return found
  }
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- src/api/mockClient.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/api/mockClient.ts src/api/mockClient.test.ts
git commit -m "feat: add MockApiClient serving generator output as raw JSON"
```

---

### Task 6: HttpApiClient

**Files:**
- Create: `src/api/httpClient.ts`
- Test: `src/api/httpClient.test.ts`

- [ ] **Step 1: Write failing tests (with mocked fetch)**

```typescript
import { describe, it, expect, vi, afterEach } from 'vitest'
import { HttpApiClient } from './httpClient'
import { ApiError } from './client'

function mockFetch(status: number, body: unknown) {
  return vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  } as Response)
}

afterEach(() => { vi.restoreAllMocks() })

describe('HttpApiClient', () => {
  it('listAccounts GETs the accounts endpoint and returns the envelope', async () => {
    const envelope = { data: [], page: 1, pageSize: 50, total: 0 }
    vi.stubGlobal('fetch', mockFetch(200, envelope))
    const client = new HttpApiClient('https://api.example.com')
    const res = await client.listAccounts({ page: 1, pageSize: 50 })
    expect(res).toEqual(envelope)
    expect(fetch).toHaveBeenCalledWith(
      'https://api.example.com/accounts?page=1&pageSize=50',
      expect.any(Object),
    )
  })

  it('throws ApiError on a non-2xx response', async () => {
    vi.stubGlobal('fetch', mockFetch(500, { message: 'boom' }))
    const client = new HttpApiClient('https://api.example.com')
    await expect(client.listAccounts()).rejects.toBeInstanceOf(ApiError)
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- src/api/httpClient.test.ts`
Expected: FAIL — cannot find module `./httpClient`.

- [ ] **Step 3: Implement `src/api/httpClient.ts`**

```typescript
import type { ApiClient } from './client'
import { ApiError } from './client'
import type { AccountListParams, AccountListResponse, RawAccountBundle } from './types'

// Real API transport. Returns the same raw shapes MockApiClient produces, so it
// is a drop-in swap. Endpoints are assumed REST-ish; adjust paths to match the
// real backend when it exists.
export class HttpApiClient implements ApiClient {
  constructor(private readonly baseUrl: string) {}

  private async get<T>(path: string): Promise<T> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      headers: { Accept: 'application/json' },
    })
    if (!res.ok) {
      throw new ApiError(res.status, `GET ${path} failed with ${res.status}`)
    }
    return res.json() as Promise<T>
  }

  listAccounts(params: AccountListParams = {}): Promise<AccountListResponse> {
    const qs = new URLSearchParams()
    if (params.page != null) qs.set('page', String(params.page))
    if (params.pageSize != null) qs.set('pageSize', String(params.pageSize))
    const suffix = qs.toString() ? `?${qs.toString()}` : ''
    return this.get<AccountListResponse>(`/accounts${suffix}`)
  }

  getAccount(id: string): Promise<RawAccountBundle> {
    return this.get<RawAccountBundle>(`/accounts/${id}`)
  }
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- src/api/httpClient.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/api/httpClient.ts src/api/httpClient.test.ts
git commit -m "feat: add HttpApiClient (fetch-based swap target)"
```

---

### Task 7: Client factory (env selection)

**Files:**
- Create: `src/api/index.ts`
- Test: `src/api/index.test.ts`

- [ ] **Step 1: Write failing tests**

```typescript
import { describe, it, expect } from 'vitest'
import { createApiClient } from './index'
import { MockApiClient } from './mockClient'
import { HttpApiClient } from './httpClient'

describe('createApiClient', () => {
  it('returns a MockApiClient when no base URL is configured', () => {
    expect(createApiClient(undefined)).toBeInstanceOf(MockApiClient)
  })

  it('returns an HttpApiClient when a base URL is configured', () => {
    expect(createApiClient('https://api.example.com')).toBeInstanceOf(HttpApiClient)
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- src/api/index.test.ts`
Expected: FAIL — `createApiClient is not a function`.

- [ ] **Step 3: Implement `src/api/index.ts`**

```typescript
import type { ApiClient } from './client'
import { MockApiClient } from './mockClient'
import { HttpApiClient } from './httpClient'

export type { ApiClient } from './client'
export { ApiError } from './client'

// Pure selector — testable without env. Pass a base URL to get the real client,
// omit it for the local mock.
export function createApiClient(baseUrl: string | undefined): ApiClient {
  if (baseUrl && baseUrl.trim() !== '') return new HttpApiClient(baseUrl)
  return new MockApiClient()
}

// The app-wide singleton, wired from Vite env. Set VITE_API_BASE_URL to swap
// from the local mock to a real backend — no other code changes required.
export const apiClient: ApiClient = createApiClient(
  import.meta.env.VITE_API_BASE_URL as string | undefined,
)
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- src/api/index.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/api/index.ts src/api/index.test.ts
git commit -m "feat: add API client factory with VITE_API_BASE_URL env swap"
```

---

### Task 8: Async DashboardProvider

**Files:**
- Modify: `src/app/store.tsx`
- Test: `src/app/store.test.tsx`

**Note:** `useDashboard` gains `status`/`error`/`refetch`. `accounts`/`channels` remain arrays (empty until ready). `useAccount`/`useChannel` keep working unchanged because they read `accounts`/`channels`.

- [ ] **Step 1: Rewrite `src/app/store.test.tsx`**

```typescript
import { describe, it, expect } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { DashboardProvider, useDashboard } from './store'
import { MockApiClient } from '../api/mockClient'
import { ApiError } from '../api/client'
import type { ApiClient } from '../api/client'

function Probe() {
  const { status, accounts, channels } = useDashboard()
  return (
    <div>
      <span data-testid="status">{status}</span>
      <span data-testid="accounts">{accounts.length}</span>
      <span data-testid="channels">{channels.length}</span>
    </div>
  )
}

describe('DashboardProvider', () => {
  it('starts loading, then exposes assessed accounts and channels', async () => {
    render(
      <DashboardProvider client={new MockApiClient({ seed: 7, count: 12, latencyMs: 0 })}>
        <Probe />
      </DashboardProvider>,
    )
    await waitFor(() => expect(screen.getByTestId('status').textContent).toBe('ready'))
    expect(screen.getByTestId('accounts').textContent).toBe('12')
    expect(screen.getByTestId('channels').textContent).toBe('4')
  })

  it('exposes an error status when the client fails', async () => {
    const failing: ApiClient = {
      listAccounts: () => Promise.reject(new ApiError(500, 'boom')),
      getAccount: () => Promise.reject(new ApiError(500, 'boom')),
    }
    render(
      <DashboardProvider client={failing}>
        <Probe />
      </DashboardProvider>,
    )
    await waitFor(() => expect(screen.getByTestId('status').textContent).toBe('error'))
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- src/app/store.test.tsx`
Expected: FAIL — `DashboardProvider` does not accept `client`, no `status`.

- [ ] **Step 3: Rewrite `src/app/store.tsx`**

```typescript
import { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react'
import type { ReactNode } from 'react'
import type { AccountAssessment, ChannelAssessment } from '../domain/types'
import type { RawAccountBundle } from '../api/types'
import { normalizeBundle } from '../adapters/normalize'
import { assessPortfolio, assessAllChannels } from './pipeline'
import { apiClient as defaultClient } from '../api'
import type { ApiClient } from '../api'

export type LoadStatus = 'loading' | 'ready' | 'error'

interface DashboardState {
  status: LoadStatus
  accounts: AccountAssessment[]
  channels: ChannelAssessment[]
  error: Error | null
  refetch: () => void
}

const Ctx = createContext<DashboardState | null>(null)

export function DashboardProvider({
  children, client = defaultClient,
}: { children: ReactNode; client?: ApiClient }) {
  const [raw, setRaw] = useState<RawAccountBundle[] | null>(null)
  const [status, setStatus] = useState<LoadStatus>('loading')
  const [error, setError] = useState<Error | null>(null)
  const [nonce, setNonce] = useState(0)

  const refetch = useCallback(() => setNonce((n) => n + 1), [])

  useEffect(() => {
    let cancelled = false
    setStatus('loading')
    setError(null)
    client
      .listAccounts()
      .then((res) => {
        if (cancelled) return
        setRaw(res.data)
        setStatus('ready')
      })
      .catch((e: unknown) => {
        if (cancelled) return
        setError(e instanceof Error ? e : new Error(String(e)))
        setStatus('error')
      })
    return () => { cancelled = true }
  }, [client, nonce])

  const bundles = useMemo(() => (raw ? raw.map(normalizeBundle) : []), [raw])
  const accounts = useMemo(() => assessPortfolio(bundles), [bundles])
  const channels = useMemo(() => assessAllChannels(bundles, accounts), [bundles, accounts])

  return (
    <Ctx.Provider value={{ status, accounts, channels, error, refetch }}>
      {children}
    </Ctx.Provider>
  )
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

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- src/app/store.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/app/store.tsx src/app/store.test.tsx
git commit -m "feat: async DashboardProvider fetches via ApiClient with loading/error states"
```

---

### Task 9: Loading/error boundary

**Files:**
- Create: `src/ui/DashboardBoundary.tsx`
- Test: `src/ui/DashboardBoundary.test.tsx`

- [ ] **Step 1: Write failing tests**

```typescript
import { describe, it, expect } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { DashboardProvider } from '../app/store'
import { DashboardBoundary } from './DashboardBoundary'
import { MockApiClient } from '../api/mockClient'
import { ApiError } from '../api/client'
import type { ApiClient } from '../api/client'

describe('DashboardBoundary', () => {
  it('shows a loading state, then renders children when ready', async () => {
    render(
      <DashboardProvider client={new MockApiClient({ count: 4, latencyMs: 0 })}>
        <DashboardBoundary>
          <div data-testid="child">loaded</div>
        </DashboardBoundary>
      </DashboardProvider>,
    )
    await waitFor(() => expect(screen.getByTestId('child')).toBeInTheDocument())
  })

  it('shows an error state with a retry button when the client fails', async () => {
    const failing: ApiClient = {
      listAccounts: () => Promise.reject(new ApiError(500, 'boom')),
      getAccount: () => Promise.reject(new ApiError(500, 'boom')),
    }
    render(
      <DashboardProvider client={failing}>
        <DashboardBoundary>
          <div data-testid="child">loaded</div>
        </DashboardBoundary>
      </DashboardProvider>,
    )
    await waitFor(() => expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument())
    expect(screen.queryByTestId('child')).not.toBeInTheDocument()
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- src/ui/DashboardBoundary.test.tsx`
Expected: FAIL — cannot find module `./DashboardBoundary`.

- [ ] **Step 3: Implement `src/ui/DashboardBoundary.tsx`**

```typescript
import type { ReactNode } from 'react'
import { useDashboard } from '../app/store'

// Gates the app on data load: children only mount once data is ready, so every
// consumer of useDashboard() can assume accounts/channels are populated.
export function DashboardBoundary({ children }: { children: ReactNode }) {
  const { status, error, refetch } = useDashboard()

  if (status === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center text-slate-500">
        <span>Loading platform data…</span>
      </div>
    )
  }

  if (status === 'error') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 text-slate-600">
        <p>Couldn’t load platform data{error ? `: ${error.message}` : ''}.</p>
        <button
          type="button"
          onClick={refetch}
          className="rounded bg-slate-800 px-4 py-2 text-white hover:bg-slate-700"
        >
          Retry
        </button>
      </div>
    )
  }

  return <>{children}</>
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- src/ui/DashboardBoundary.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/ui/DashboardBoundary.tsx src/ui/DashboardBoundary.test.tsx
git commit -m "feat: add DashboardBoundary loading/error gate"
```

---

### Task 10: Wire the boundary into the app + full-suite verification

**Files:**
- Modify: `src/App.tsx`
- Test: `src/App.test.tsx` (verify still passes; adjust for async if needed)

- [ ] **Step 1: Inspect the current App test**

Run: `cat src/App.test.tsx`
Note whether it asserts on content that now renders only after data loads. If it renders `<App />` and checks for logged-out content (LoginPage), it is unaffected. If it checks for dashboard content, those assertions must become async (`await screen.findBy...`).

- [ ] **Step 2: Wire `DashboardBoundary` into `src/App.tsx`**

Update the `AuthenticatedApp` component to wrap the router in the boundary:

```typescript
import { DashboardBoundary } from './ui/DashboardBoundary'

function AuthenticatedApp() {
  return (
    <DashboardProvider>
      <DashboardBoundary>
        <BrowserRouter>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<AccountsView />} />
              <Route path="accounts/:id" element={<AccountPage />} />
              <Route path="platforms" element={<Navigate to="/" replace />} />
              <Route path="platforms/:channel" element={<PlatformPage />} />
              <Route path="*" element={<AccountsView />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </DashboardBoundary>
    </DashboardProvider>
  )
}
```

Remove the now-unused `seed={7} count={48}` props from `DashboardProvider` (data volume is configured in the mock client; default count is 48).

- [ ] **Step 3: Adjust `src/App.test.tsx` if needed**

If Step 1 showed dashboard-content assertions, wrap them in `await screen.findBy...` / `waitFor`. If the test only exercises the login gate, leave it unchanged.

- [ ] **Step 4: Run the full test suite**

Run: `npm test`
Expected: PASS — all suites green.

- [ ] **Step 5: Typecheck + lint + build**

Run: `npx tsc -b && npm run lint && npm run build`
Expected: no errors.

- [ ] **Step 6: Manual smoke check**

Run: `npm run dev`, open the app, log in. Expected: brief "Loading platform data…" then the dashboard populates exactly as before. (Optional) create `.env.local` with `VITE_API_BASE_URL=https://example.invalid` and reload to confirm the error state + Retry render — then remove it.

- [ ] **Step 7: Commit**

```bash
git add src/App.tsx src/App.test.tsx
git commit -m "feat: gate app on async data load via DashboardBoundary"
```

---

## Self-Review

**Spec coverage:**
- Swappable `ApiClient` interface + Mock/Http implementations + env factory — Tasks 4–7. ✓
- Wire types in `api/types.ts`, raw shapes for account/connection/post/cursor/quota + envelope — Task 1. ✓
- Normalization client-side via adapters — Tasks 2–3, applied in store Task 8. ✓
- Async provider with `{ status, accounts, channels, error, refetch }` — Task 8. ✓
- Engine/pipeline untouched; scoring client-side — confirmed (no engine/pipeline tasks). ✓
- Shared loading/error boundary in the app shell — Tasks 9–10. ✓
- `VITE_API_BASE_URL` swap — Task 7. ✓
- Tests: mockClient, store async, view/app loading-error — Tasks 5, 8, 9, 10. ✓
- Documented deviations (no `listChannels`; `getAccount` built but not UI-wired) — stated in header. ✓

**Placeholder scan:** No TBD/TODO; every code step shows full code. ✓

**Type consistency:** `RawAccountBundle`, `AccountListResponse`, `ApiClient`, `ApiError`, `LoadStatus`, `createApiClient`, `apiClient`, `MockApiClient`, `HttpApiClient`, `normalizeBundle`, `generateRawAccount`, `generateRawPortfolio` used consistently across tasks. `listAccounts`/`getAccount` signatures match between interface (Task 4), implementations (Tasks 5–6), and consumer (Task 8). ✓

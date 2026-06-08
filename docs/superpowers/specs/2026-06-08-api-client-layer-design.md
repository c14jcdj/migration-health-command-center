# Swappable API Client Layer — Design

**Date:** 2026-06-08
**Status:** Approved (design); pending implementation plan

## Problem

The app is moving from a demo to a production build that must scale. Today all
data originates from a synthetic generator (`generatePortfolio`) called
synchronously in `src/app/store.tsx`. We need the app to fetch its data through
an **asynchronous API boundary** that can be swapped from simulated calls to
real HTTP endpoints later by changing configuration only — with **no changes to
the UI, scoring engine, or store** at swap time.

## Goal

Insert a typed, swappable `ApiClient` at the single fake-data seam. A mock
implementation serves the existing generator output as JSON (with simulated
latency/errors) now; an HTTP implementation swaps in later via an env var. The
JSON shape the mock returns is the same shape real data will arrive in.

### Non-goals

- Building a real backend or real endpoints (the HTTP client is the swap target,
  largely stubbed until endpoints exist).
- Moving the scoring engine server-side (kept client-side; see Decision C).
- Adopting a data-fetching library now (TanStack Query is a deliberate later
  step; see Decision A).

## Current architecture (for reference)

Strictly layered, with exactly one coupling to fake data:

```
generatePortfolio(count, seed)   ← src/sim/generator.ts   (the only fake-data source)
  │  builds RawConnection/RawPost (snake_case, API-shaped)
  │  → normalizeConnection / normalizePost   ← src/adapters/normalize.ts
  ▼
AccountBundle[]                  ← src/domain/types.ts (camelCase domain types)
  │
  ├─ assessPortfolio(sim)      → AccountAssessment[]   ← src/app/pipeline.ts + engine/*
  └─ assessAllChannels(sim, …) → ChannelAssessment[]
  ▼
DashboardProvider (useMemo, synchronous)   ← src/app/store.tsx
  ▼
useDashboard / useAccount / useChannel → UI
```

The generator already produces snake_case "raw" payloads and runs them through
`adapters/normalize.ts` — i.e. an API-response adapter layer already exists. The
engine operates on `AccountBundle[]` regardless of origin. The only obstacle is
that the provider is synchronous and a real API is asynchronous.

## Locked decisions

- **A — Data-fetching state:** Custom async provider now (`useState`/`useEffect`
  in `DashboardProvider`), with the `ApiClient` layer shaped so TanStack Query
  can drop in later without touching the UI.
- **B — Endpoint granularity:** Resource-oriented and pagination-ready
  signatures from day one, even though the mock returns everything at once
  initially.
- **C — Scoring location:** API returns **raw** snake_case data; normalization
  and scoring run **client-side**, unchanged. The seam still permits moving
  scoring server-side later if scale demands it.

## Target architecture

```
UI → DashboardProvider → ApiClient (interface)
                              ├── MockApiClient   ← serves generator output as JSON, w/ latency  (today)
                              └── HttpApiClient   ← fetch() against VITE_API_BASE_URL            (the swap)
                          ↓ raw JSON (snake_case wire shape)
                  adapters/normalize.ts  →  AccountBundle[]
                          ↓
                  engine/* scoring (client-side, unchanged)
                          ↓
                  DashboardProvider context → UI
```

Swapping `MockApiClient` → `HttpApiClient` changes only where the raw JSON comes
from. Every arrow after the client is identical.

## Components

### New: `src/api/`

| File | Purpose |
|---|---|
| `src/api/types.ts` | Wire/DTO shapes. `RawConnection` and `RawPost` move here from `normalize.ts`. Adds raw shapes for account, cursor, quota, and channel rollups, plus response envelopes (e.g. `AccountListResponse { data, page, pageSize, total }`). Single source of truth for wire shapes. |
| `src/api/client.ts` | The `ApiClient` **interface**: `listAccounts(params): Promise<AccountListResponse>`, `getAccount(id): Promise<RawAccountBundle>`, `listChannels(): Promise<RawChannelRollup[]>`. Plus `ApiError` type (status, message). |
| `src/api/mockClient.ts` | `MockApiClient` implementing `ApiClient`. Wraps `generatePortfolio`, returns JSON-serializable raw payloads, simulates network latency, and can simulate error responses (for testing error states). Honors pagination params. |
| `src/api/httpClient.ts` | `HttpApiClient` implementing `ApiClient` via `fetch()` against `VITE_API_BASE_URL`. The swap target; thin, mostly stubbed/untested until real endpoints exist. Maps non-2xx responses to `ApiError`. |
| `src/api/index.ts` | Factory selecting the implementation from env: `VITE_API_BASE_URL` set → `HttpApiClient`, else → `MockApiClient`. |

### Changed

- **`src/app/store.tsx`** → asynchronous. `DashboardProvider` fetches via the
  client in `useEffect` and exposes
  `{ status: 'loading' | 'error' | 'ready', accounts, channels, error, refetch }`.
  Normalization + scoring still run client-side (memoized) once raw data
  arrives. `useDashboard`/`useAccount`/`useChannel` updated to the new state
  shape.
- **`src/adapters/normalize.ts`** → imports raw types from `api/types.ts`
  instead of declaring them. Normalization logic unchanged.
- **Consumer components** (`AccountsView`, `AccountPage`, `PlatformPage`, and any
  view reading dashboard state) → handle `loading`/`error` states via a shared
  boundary (see Error handling).

## Data flow

`MockApiClient.listAccounts()` → raw JSON → `normalize.ts` → `AccountBundle[]`
→ `assessPortfolio` / `assessAllChannels` → context → UI. Swapping to
`HttpApiClient` changes only the source of the raw JSON.

## Error handling

- The `ApiClient` throws a typed `ApiError` (HTTP status + message) on failure.
- `DashboardProvider` catches it, sets `status: 'error'`, stores `error`, and
  exposes `refetch()` to retry.
- A small shared loading/error UI lives at the provider boundary (a dedicated
  boundary component used inside the authenticated app shell) so individual
  views stay simple and don't each re-implement loading/error markup.

## Configuration / the swap

- `VITE_API_BASE_URL` (Vite env var) controls the active client.
  - Unset → `MockApiClient` (default for local/demo data).
  - Set → `HttpApiClient` pointed at that base URL.
- Swapping requires no code changes in UI, engine, store, or normalize.

## Testing

- `src/api/mockClient.test.ts` (new) — returns well-formed raw data, honors
  pagination params, simulates error responses.
- `src/app/store.test.tsx` (update) — async loading → ready → error paths.
- Engine / pipeline / normalize tests — **unchanged** (the central benefit:
  the value-producing logic is untouched).
- App / view tests — add loading and error-state assertions.

## Risks & mitigations

- **Async churn across views.** Mitigated by a single shared loading/error
  boundary rather than per-view handling.
- **Wire-shape drift between mock and future real API.** Mitigated by a single
  source of truth in `api/types.ts` that both clients implement against.
- **Pagination introduced before it's needed.** Signatures are pagination-ready,
  but the mock may return a full page initially; UI consumes the envelope so
  real pagination later is additive, not breaking.

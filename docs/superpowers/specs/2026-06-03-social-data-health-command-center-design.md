# Social Data Health Command Center — Design

> **Demo project · synthetic data.** Deterministic generated data only — no real creator or platform data.

## Summary

Repoint the existing "Migration Health Command Center" from monitoring an impact.com
platform migration to **monitoring our social data pipeline**. It is a **monitoring
tool**: per-account and per-platform health, plus a ranked "needs attention" queue
surfacing what is broken right now. No recommendations playbook and no time machine.

Two views:

- **Creator Accounts** (default landing) — health of each creator account, rolled up
  across that account's platform connections.
- **Platform Health** — health of each social network (Instagram, TikTok, Facebook,
  YouTube), rolled up across all connections on that network.

Both are roll-ups of the same underlying connection/post/quota data.

## Approach

Keep the clean layered architecture; change only the subject.

- `domain/` — new canonical types (accounts, connections, posts, quota) replacing
  advertisers/migration.
- `sim/` — seeded generator producing creators, their connections, posts, and quota
  usage, with failure modes injected.
- `adapters/` — keep the seam, repurposed: normalize each platform's raw API shape
  (Instagram/TikTok/Facebook payloads differ) → canonical. Supports a "swap in real
  APIs later" story.
- `engine/` — replace the 7 migration signals with the 7 monitoring categories; compute
  a 0–100 health score + status per account and per channel. Rank by severity, **not
  dollars** (no revenue framing in a pipeline monitor).
- `ui/` — two top-level views reusing the board / ranked-queue / drilldown / KPI-strip
  patterns.

Migration-specific code is **replaced in place** (git history preserves the old version).

Rejected alternatives: greenfield rewrite (discards tested, well-bounded code for no
gain); shallow relabel (can't represent connections/posts/quota, so it wouldn't fit the
data points).

## Domain model

```
Channel        = INSTAGRAM | TIKTOK | FACEBOOK | YOUTUBE

CreatorAccount = id, handle, displayName, owner (manager), connected,
                 followers (number | null)

Connection     = id, accountId, channel, active, invalid, connected,
                 tokenExpiresAt, lastConnectionSyncedAt, serviceErrorCode (null = ok)

Post           = id, accountId, channel, postDate, ingestionCreatedAt,
                 analyticsUpdated (null = missing), impressions, engagementRate,
                 hasMedia, expectsMedia, deleted

DiscoveryCursor= connectionId, lastRun, complete

QuotaUsage     = channel, day, used, limit
```

- A `CreatorAccount` has many `Connection`s (one per channel).
- Account health rolls up across its connections; channel health rolls up across all
  connections on that channel.
- Every field maps onto one of the 7 data-point categories below — nothing is unmodeled.

## Engine — signals → health

Each category is a **signal** with severity `0..1`, computed per account (rolled from its
connections/posts) and per channel (rolled across all connections on that channel).

| # | Signal | Severity driven by |
|---|--------|--------------------|
| 1 | **Connection Health** | % connections `active && !invalid`; tokens expiring ≤7 / ≤30 days; token-refresh failure rate; `serviceErrorCode` present |
| 2 | **Data Freshness** | time since `lastConnectionSyncedAt`; `postDate`→`ingestionCreatedAt` gap; `analyticsUpdated` lag; discovery cursor `lastRun` staleness |
| 3 | **Ingestion Degradation** | post-volume drop vs the account's own trailing baseline; cursors with `complete=false`; connected accounts with no recent posts |
| 4 | **Engagement Anomalies** | sudden engagement-rate drops; recent posts with 0 impressions; `analyticsUpdated` null |
| 5 | **API Quota** | daily quota-usage trend; approaching limit; exhaustion windows |
| 6 | **Platform Issues** | error rate by channel; connection validity by channel; `serviceErrorCode` downtime clustering (primarily a channel-view signal) |
| 7 | **Data Quality** | `followers=null`; posts missing media when `expectsMedia`; `deleted=true` trending up |

**Health score** = `100 − weighted Σ(severity)`, bucketed into
`healthy / watch / at-risk / critical` (reuse existing status thresholds).
**Root cause** = highest-severity signal, shown as the headline reason in the queue.
**Ranking** = by health score / severity, worst first. No dollar values.

### Silent volume-drop detector (signal 3 detail)

Detects ingestion quietly thinning out while the connection still reports
`connected=true`. Compares each account against **its own** recent history, not a global
threshold (a fixed count over- or under-fires depending on the creator's normal cadence).

- Windows: **last 7 days vs prior 7 days** (this week vs last week).
- Severity scales with the **relative** drop: ~−40% = watch, ~−70% = at-risk,
  −100% while still `connected=true` = critical (strongest silent-failure signal).
- **Small-baseline damping**: when an account's baseline volume is near-zero (genuinely
  low-frequency creator), a 1→0 swing is damped so it does not manufacture a false alarm.

This is the same pattern the current app uses for revenue (same-baseline, sustained-drop
detection), repointed from GMV to post-ingestion volume.

## UI & navigation

Two top-level views switched via header tabs (replacing the single dashboard). Both reuse
existing board / ranked-queue / KPI-strip / drilldown patterns.

### View A — Creator Accounts (default landing)

- **KPI strip**: counts by status (healthy / watch / at-risk / critical); connections
  expiring ≤7 days; accounts with a silent volume drop; accounts stale (no recent sync).
  Clicking a KPI filters the board.
- **Account board**: a card per creator — handle, health-colored status, channel icons
  for its connections, top problem (root-cause signal).
- **Needs-attention queue** (right rail): accounts ranked worst-first by health score,
  each row showing the root-cause one-liner (e.g. "TikTok token expired 2d ago",
  "−80% post volume vs last week").
- **Account drilldown** (`/accounts/:id`): the creator's connections with per-connection
  health; the 7 signal categories with their detail strings; a freshness view (last sync
  / ingestion lag); recent posts (impressions, engagement, analytics-updated,
  media/deleted flags).

### View B — Platform Health (`/platforms`)

- A card per channel with an aggregate health score and channel-level rollups: % valid
  connections, token-refresh failure rate, error rate, quota usage vs limit, freshness.
- **Platform drilldown** (`/platforms/:channel`): error-code distribution,
  connection-validity breakdown, quota-consumption trend, and the list of accounts whose
  problems trace to this channel.

### Routing

```
/                     → Creator Accounts (board + needs-attention queue)
/accounts/:id         → account drilldown
/platforms            → Platform Health (channel cards)
/platforms/:channel   → platform drilldown
```

Header keeps Rakuten Advertising branding; subtitle changes to
"Social data pipeline · synthetic demo data". "How it works" methodology modal stays,
rewritten for the monitoring signals.

## Synthetic data

Seeded, deterministic generator producing ~40 creator accounts, each with 1–4 channel
connections and a trailing history of posts + quota usage. Injects the failure modes the
categories describe so every signal has something real to detect:

- expiring/expired tokens, `invalid=true`, populated `serviceErrorCode` clusters (downtime)
- stale `lastConnectionSyncedAt`, large `postDate→ingestionCreatedAt` gaps, lagging/null
  `analyticsUpdated`
- silent volume drops, `complete=false` cursors, connected-but-no-recent-posts accounts
- zero-impression posts, sudden engagement drops
- quota trending toward / hitting limits
- `followers=null`, missing media, rising `deleted=true`

Most accounts are healthy; a tagged subset carries each failure so the views and queue
are populated and demoable.

## Error handling

Pure functions throughout. Signals degrade gracefully on missing data (a null field
becomes a data-quality signal, never a crash). Channel rollups handle "no connections on
this channel yet" cleanly.

## Testing

Preserve the current testing discipline.

- **Unit**: each of the 7 signal calculators (including small-baseline damping edge case);
  health-score/status bucketing; account and channel rollups; generator determinism.
- **Component**: account board, needs-attention queue, KPI filtering, both drilldowns.
- Migration-specific tests are replaced, not kept.

## Out of scope

- Recommendations / playbook (removed).
- Time machine / clock scrubbing (removed).
- Dollar / revenue framing (removed).
- Real platform API integration (adapters keep the seam; implementation stays synthetic).

# Migration Health Command Center — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a client-side React demo that watches advertisers migrating from Beacon's legacy platform onto Cascade, detects post-cutover performance degradation on synthetic data, and surfaces a ranked, dollar-valued at-risk queue with root-cause diagnoses and AM playbooks.

**Architecture:** Layered and framework-agnostic at the core. A seeded simulator emits per-platform raw data → adapters normalize each platform to a canonical shape → reconciliation joins each advertiser's pre/post timeline → a pure engine computes baselines, anomaly signals, health scores, and recommendations → React renders the dashboard. The simulator sits behind the same interface real API clients would, so it can be swapped for production data without touching the engine or UI.

**Tech Stack:** Vite + React + TypeScript + Tailwind CSS + Recharts (charts) + Vitest (tests).

---

## File Structure

```
src/
  domain/types.ts              Canonical types shared by every layer
  sim/rng.ts                   Deterministic seeded PRNG
  sim/scenarios.ts             Failure-mode scenario definitions
  sim/generator.ts             Generates per-platform raw data + AccountFacts
  adapters/beacon.ts          Beacon raw -> canonical PerformancePoint
  adapters/cascade.ts           Cascade raw -> canonical PerformancePoint
  adapters/reconcile.ts        Merge pre/post into one unified timeline
  engine/baseline.ts           Expected-value baseline + sustained-drop helpers
  engine/signals.ts            Per-signal diagnosis functions
  engine/score.ts              assess(): Diagnosis + HealthScore
  engine/recommend.ts          Root-cause -> AM action + talking point
  app/pipeline.ts              Orchestrates sim -> adapters -> engine for a given day
  app/store.tsx                React context: portfolio state + time machine
  ui/PortfolioBoard.tsx        Status grid + headline $-at-risk
  ui/AtRiskQueue.tsx           Ranked at-risk list
  ui/AccountDrilldown.tsx      Pre/post chart + signals
  ui/PlaybookPanel.tsx         Recommended action + talking point
  ui/DemoControls.tsx          Advance time / inject failure
  App.tsx                      Composition
  main.tsx                     React entry
tests/                         Mirrors src/ for *.test.ts
```

---

### Task 0: Scaffold project

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `tailwind.config.js`, `postcss.config.js`, `index.html`, `src/main.tsx`, `src/App.tsx`, `src/index.css`

- [ ] **Step 1: Initialize project and install dependencies**

Run:
```bash
cd /Users/chermainespence/migration-health-command-center
npm create vite@latest . -- --template react-ts
npm install
npm install -D tailwindcss postcss autoprefixer vitest @testing-library/react @testing-library/jest-dom jsdom
npm install recharts
npx tailwindcss init -p
git init
```
Expected: Vite project files created; dependencies installed; `.git` created.

- [ ] **Step 2: Configure Tailwind**

Replace `tailwind.config.js`:
```js
/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: { extend: {} },
  plugins: [],
}
```
Replace `src/index.css`:
```css
@tailwind base;
@tailwind components;
@tailwind utilities;
```

- [ ] **Step 3: Configure Vitest**

Replace `vite.config.ts`:
```ts
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test-setup.ts'],
  },
})
```
Create `src/test-setup.ts`:
```ts
import '@testing-library/jest-dom'
```
Add to `package.json` scripts: `"test": "vitest run"`, `"test:watch": "vitest"`.

- [ ] **Step 4: Verify the toolchain runs**

Run: `npm run test -- --passWithNoTests`
Expected: Vitest starts and exits 0 with no tests found.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "chore: scaffold Vite + React + TS + Tailwind + Vitest"
```

---

### Task 1: Domain types

**Files:**
- Create: `src/domain/types.ts`

- [ ] **Step 1: Write the canonical types**

```ts
export type Platform = 'beacon' | 'cascade'
export type MigrationStatus = 'not-started' | 'in-progress' | 'live'

export interface Advertiser {
  id: string
  name: string
  amOwner: string
  contractValue: number // annual $, used for $-at-risk
  migrationStatus: MigrationStatus
  goLiveDay: number // timeline day index when cutover happens
}

export interface Partner {
  id: string
  name: string
  migrated: boolean
  revenueShare: number // 0..1 share of advertiser's pre-migration revenue
}

export interface AccountFacts {
  advertiserId: string
  partners: Partner[]
  commissionRatePre: number // commission as fraction of sales
  commissionRatePost: number
  catalogItemCountPre: number // 0 = feed missing
  catalogItemCountPost: number
  attributionWindowPreDays: number
  attributionWindowPostDays: number
}

export interface PerformancePoint {
  advertiserId: string
  day: number
  platform: Platform
  clicks: number
  orders: number
  sales: number // GMV
  commission: number
}

export type SignalKind =
  | 'revenue'
  | 'conversionRate'
  | 'traffic'
  | 'partnerParticipation'
  | 'trackingIntegrity'
  | 'financialParity'
  | 'catalogStatus'

export interface Signal {
  kind: SignalKind
  severity: number // 0 (fine) .. 1 (critical)
  detail: string
  isArtifact: boolean // true => explained by a measurement change, not real loss
}

export interface Diagnosis {
  signals: Signal[]
  rootCause: Signal | null // highest-severity non-artifact signal
}

export type HealthStatus = 'healthy' | 'watch' | 'at-risk' | 'critical'

export interface HealthScore {
  advertiserId: string
  score: number // 0..100, 100 = perfectly healthy
  status: HealthStatus
  dollarsAtRisk: number
}

export interface Recommendation {
  action: string
  talkingPoint: string
}

export interface AccountAssessment {
  advertiser: Advertiser
  facts: AccountFacts
  timeline: PerformancePoint[] // unified pre + post
  diagnosis: Diagnosis
  health: HealthScore
  recommendation: Recommendation | null
}

export const TIMELINE_DAYS = 56 // 28 pre-cutover + 28 post-cutover
export const DEFAULT_GO_LIVE_DAY = 28
```

- [ ] **Step 2: Verify it type-checks**

Run: `npx tsc --noEmit`
Expected: exits 0, no errors.

- [ ] **Step 3: Commit**

```bash
git add src/domain/types.ts
git commit -m "feat: canonical domain types"
```

---

### Task 2: Deterministic PRNG

**Files:**
- Create: `src/sim/rng.ts`
- Test: `src/sim/rng.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from 'vitest'
import { makeRng } from './rng'

describe('makeRng', () => {
  it('is deterministic for a given seed', () => {
    const a = makeRng(42)
    const b = makeRng(42)
    expect([a(), a(), a()]).toEqual([b(), b(), b()])
  })

  it('returns values in [0, 1)', () => {
    const r = makeRng(1)
    for (let i = 0; i < 100; i++) {
      const v = r()
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThan(1)
    }
  })

  it('differs across seeds', () => {
    expect(makeRng(1)()).not.toEqual(makeRng(2)())
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- src/sim/rng.test.ts`
Expected: FAIL — cannot find module `./rng`.

- [ ] **Step 3: Write minimal implementation (mulberry32)**

```ts
// Deterministic, seedable PRNG. Avoids Math.random so demos are reproducible.
export function makeRng(seed: number): () => number {
  let a = seed >>> 0
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- src/sim/rng.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add src/sim/rng.ts src/sim/rng.test.ts
git commit -m "feat: deterministic seeded PRNG"
```

---

### Task 3: Failure-mode scenarios

**Files:**
- Create: `src/sim/scenarios.ts`
- Test: `src/sim/scenarios.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from 'vitest'
import { SCENARIOS, scenarioById } from './scenarios'

describe('scenarios', () => {
  it('exposes the seven demo scenarios', () => {
    expect(SCENARIOS.map((s) => s.id).sort()).toEqual(
      [
        'attribution-artifact',
        'commission-mismatch',
        'feed-not-imported',
        'gradual-decay',
        'healthy',
        'top-publisher-drop',
        'tracking-gap',
      ].sort(),
    )
  })

  it('looks up a scenario by id', () => {
    expect(scenarioById('healthy').id).toBe('healthy')
  })

  it('marks attribution-artifact as a measurement-only change', () => {
    expect(scenarioById('attribution-artifact').isMeasurementOnly).toBe(true)
    expect(scenarioById('top-publisher-drop').isMeasurementOnly).toBe(false)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- src/sim/scenarios.test.ts`
Expected: FAIL — cannot find module `./scenarios`.

- [ ] **Step 3: Write minimal implementation**

```ts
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- src/sim/scenarios.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add src/sim/scenarios.ts src/sim/scenarios.test.ts
git commit -m "feat: failure-mode scenario catalog"
```

---

### Task 4: Synthetic data generator

**Files:**
- Create: `src/sim/generator.ts`
- Test: `src/sim/generator.test.ts`

Raw shapes intentionally use each platform's native field names so the adapters have real
normalization work to do.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from 'vitest'
import { generateAccount, generatePortfolio } from './generator'

describe('generateAccount', () => {
  it('produces 28 pre-cutover beacon rows and 28 post-cutover cascade rows', () => {
    const acct = generateAccount(0, 'healthy', 7)
    expect(acct.beaconRaw).toHaveLength(28)
    expect(acct.cascadeRaw).toHaveLength(28)
    expect(acct.beaconRaw.every((r) => r.date < 28)).toBe(true)
    expect(acct.cascadeRaw.every((r) => r.Day >= 28)).toBe(true)
  })

  it('is deterministic for a given index+seed', () => {
    const a = generateAccount(3, 'healthy', 1)
    const b = generateAccount(3, 'healthy', 1)
    expect(a.beaconRaw).toEqual(b.beaconRaw)
    expect(a.cascadeRaw).toEqual(b.cascadeRaw)
  })

  it('drops post-cutover orders to near zero for tracking-gap', () => {
    const acct = generateAccount(1, 'tracking-gap', 5)
    const postOrders = acct.cascadeRaw.reduce((s, r) => s + r.Actions, 0)
    const preOrders = acct.beaconRaw.reduce((s, r) => s + r.num_orders, 0)
    expect(postOrders).toBeLessThan(preOrders * 0.25)
    // clicks keep flowing during a tracking gap
    const postClicks = acct.cascadeRaw.reduce((s, r) => s + r.Clicks, 0)
    expect(postClicks).toBeGreaterThan(0)
  })

  it('keeps post-cutover orders healthy for the healthy scenario', () => {
    const acct = generateAccount(2, 'healthy', 5)
    const postOrders = acct.cascadeRaw.reduce((s, r) => s + r.Actions, 0)
    const preOrders = acct.beaconRaw.reduce((s, r) => s + r.num_orders, 0)
    expect(postOrders).toBeGreaterThan(preOrders * 0.7)
  })

  it('generatePortfolio returns the requested count', () => {
    expect(generatePortfolio(12, 99)).toHaveLength(12)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- src/sim/generator.test.ts`
Expected: FAIL — cannot find module `./generator`.

- [ ] **Step 3: Write minimal implementation**

```ts
import { Advertiser, AccountFacts, Partner, DEFAULT_GO_LIVE_DAY } from '../domain/types'
import { makeRng } from './rng'
import { ScenarioId, SCENARIOS } from './scenarios'

export interface BeaconRawPoint {
  mid: string
  date: number
  clicks: number
  num_orders: number
  sale_amount: number
  commissions: number
}

export interface CascadeRawPoint {
  CampaignId: string
  Day: number
  Clicks: number
  Actions: number
  Amount: number
  Payout: number
}

export interface SimulatedAccount {
  advertiser: Advertiser
  facts: AccountFacts
  beaconRaw: BeaconRawPoint[]
  cascadeRaw: CascadeRawPoint[]
}

const PRE_DAYS = DEFAULT_GO_LIVE_DAY // 28
const POST_DAYS = 28
const WEEKDAY_FACTOR = [0.85, 1.0, 1.05, 1.05, 1.1, 1.25, 0.7] // Sun..Sat

const NAMES = [
  'Northwind', 'Acme', 'Globex', 'Initech', 'Umbra', 'Vertex', 'Lumen',
  'Cobalt', 'Sterling', 'Meridian', 'Atlas', 'Pinnacle', 'Harbor', 'Kestrel',
]

function makeFacts(id: string, scenario: ScenarioId, rng: () => number): AccountFacts {
  const partners: Partner[] = [
    { id: `${id}-p1`, name: 'TopCashback', migrated: scenario !== 'top-publisher-drop', revenueShare: 0.35 },
    { id: `${id}-p2`, name: 'Honey', migrated: true, revenueShare: 0.25 },
    { id: `${id}-p3`, name: 'Wirecutter', migrated: true, revenueShare: 0.2 },
    { id: `${id}-p4`, name: 'RetailMeNot', migrated: true, revenueShare: 0.2 },
  ]
  const baseRate = 0.08 + rng() * 0.04
  return {
    advertiserId: id,
    partners,
    commissionRatePre: baseRate,
    commissionRatePost: scenario === 'commission-mismatch' ? baseRate * 2 : baseRate,
    catalogItemCountPre: 1200 + Math.floor(rng() * 800),
    catalogItemCountPost: scenario === 'feed-not-imported' ? 0 : 1200 + Math.floor(rng() * 800),
    attributionWindowPreDays: 30,
    attributionWindowPostDays: scenario === 'attribution-artifact' ? 7 : 30,
  }
}

// Returns the multiplier applied to a post-cutover day's ORDERS/SALES for a scenario.
function postFactor(scenario: ScenarioId, facts: AccountFacts, dayIntoPost: number): number {
  switch (scenario) {
    case 'healthy':
      return 1
    case 'top-publisher-drop': {
      const lost = facts.partners.filter((p) => !p.migrated).reduce((s, p) => s + p.revenueShare, 0)
      return 1 - lost
    }
    case 'tracking-gap':
      return 0.05 // orders barely register; clicks handled separately
    case 'feed-not-imported':
      return 0.6 // feed-dependent partners cannot promote
    case 'attribution-artifact':
      return 0.82 // shorter window => fewer attributed orders (not real loss)
    case 'gradual-decay':
      return Math.max(0.4, 1 - dayIntoPost * 0.02)
    case 'commission-mismatch':
      return 0.9 // partners pull back slightly as payouts look wrong
  }
}

export function generateAccount(index: number, scenario: ScenarioId, seed: number): SimulatedAccount {
  const id = `adv-${index}`
  const rng = makeRng(seed * 1000 + index)
  const facts = makeFacts(id, scenario, rng)

  const baseClicks = 800 + Math.floor(rng() * 1200)
  const baseConv = 0.03 + rng() * 0.02
  const baseAov = 60 + rng() * 90
  const contractValue = 40000 + Math.floor(rng() * 460000)

  const advertiser: Advertiser = {
    id,
    name: `${NAMES[index % NAMES.length]} ${Math.floor(index / NAMES.length) + 1}`,
    amOwner: ['A. Rivera', 'B. Chen', 'C. Okafor', 'D. Patel'][index % 4],
    contractValue,
    migrationStatus: 'live',
    goLiveDay: PRE_DAYS,
  }

  const noise = () => 0.9 + rng() * 0.2

  const beaconRaw: BeaconRawPoint[] = []
  for (let d = 0; d < PRE_DAYS; d++) {
    const f = WEEKDAY_FACTOR[d % 7] * noise()
    const clicks = Math.round(baseClicks * f)
    const orders = Math.round(clicks * baseConv)
    const sales = Math.round(orders * baseAov)
    beaconRaw.push({
      mid: id,
      date: d,
      clicks,
      num_orders: orders,
      sale_amount: sales,
      commissions: Math.round(sales * facts.commissionRatePre),
    })
  }

  const cascadeRaw: CascadeRawPoint[] = []
  for (let i = 0; i < POST_DAYS; i++) {
    const d = PRE_DAYS + i
    const f = WEEKDAY_FACTOR[d % 7] * noise()
    const clicks = Math.round(baseClicks * f) // clicks unaffected except where noted
    const factor = postFactor(scenario, facts, i)
    const orders = Math.round(clicks * baseConv * factor)
    const sales = Math.round(orders * baseAov)
    cascadeRaw.push({
      CampaignId: id,
      Day: d,
      Clicks: clicks,
      Actions: orders,
      Amount: sales,
      Payout: Math.round(sales * facts.commissionRatePost),
    })
  }

  return { advertiser, facts, beaconRaw, cascadeRaw }
}

export function generatePortfolio(count: number, seed: number): SimulatedAccount[] {
  const out: SimulatedAccount[] = []
  for (let i = 0; i < count; i++) {
    // Deterministically spread scenarios across the portfolio; keep ~40% healthy.
    const scenario: ScenarioId =
      i % 5 === 1 ? SCENARIOS[(i % (SCENARIOS.length - 1)) + 1].id : 'healthy'
    out.push(generateAccount(i, scenario, seed))
  }
  return out
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- src/sim/generator.test.ts`
Expected: PASS (5 tests).

- [ ] **Step 5: Commit**

```bash
git add src/sim/generator.ts src/sim/generator.test.ts
git commit -m "feat: synthetic per-platform data generator with failure modes"
```

---

### Task 5: Platform adapters

**Files:**
- Create: `src/adapters/beacon.ts`, `src/adapters/cascade.ts`
- Test: `src/adapters/adapters.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from 'vitest'
import { normalizeBeacon } from './beacon'
import { normalizeCascade } from './cascade'

describe('adapters', () => {
  it('normalizes a beacon raw row to a canonical PerformancePoint', () => {
    const point = normalizeBeacon({
      mid: 'adv-0', date: 3, clicks: 100, num_orders: 4, sale_amount: 500, commissions: 40,
    })
    expect(point).toEqual({
      advertiserId: 'adv-0', day: 3, platform: 'beacon',
      clicks: 100, orders: 4, sales: 500, commission: 40,
    })
  })

  it('normalizes a cascade raw row to the same canonical shape', () => {
    const point = normalizeCascade({
      CampaignId: 'adv-0', Day: 30, Clicks: 90, Actions: 3, Amount: 360, Payout: 30,
    })
    expect(point).toEqual({
      advertiserId: 'adv-0', day: 30, platform: 'cascade',
      clicks: 90, orders: 3, sales: 360, commission: 30,
    })
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- src/adapters/adapters.test.ts`
Expected: FAIL — cannot find module `./beacon`.

- [ ] **Step 3: Write minimal implementations**

`src/adapters/beacon.ts`:
```ts
import { PerformancePoint } from '../domain/types'
import { BeaconRawPoint } from '../sim/generator'

export function normalizeBeacon(r: BeaconRawPoint): PerformancePoint {
  return {
    advertiserId: r.mid,
    day: r.date,
    platform: 'beacon',
    clicks: r.clicks,
    orders: r.num_orders,
    sales: r.sale_amount,
    commission: r.commissions,
  }
}
```

`src/adapters/cascade.ts`:
```ts
import { PerformancePoint } from '../domain/types'
import { CascadeRawPoint } from '../sim/generator'

export function normalizeCascade(r: CascadeRawPoint): PerformancePoint {
  return {
    advertiserId: r.CampaignId,
    day: r.Day,
    platform: 'cascade',
    clicks: r.Clicks,
    orders: r.Actions,
    sales: r.Amount,
    commission: r.Payout,
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- src/adapters/adapters.test.ts`
Expected: PASS (2 tests).

- [ ] **Step 5: Commit**

```bash
git add src/adapters/beacon.ts src/adapters/cascade.ts src/adapters/adapters.test.ts
git commit -m "feat: beacon + cascade normalization adapters"
```

---

### Task 6: Reconciliation

**Files:**
- Create: `src/adapters/reconcile.ts`
- Test: `src/adapters/reconcile.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from 'vitest'
import { reconcile } from './reconcile'
import { generateAccount } from '../sim/generator'

describe('reconcile', () => {
  it('merges pre + post into one sorted timeline, capped at currentDay', () => {
    const acct = generateAccount(0, 'healthy', 1)
    const timeline = reconcile(acct, 34)
    // pre = 28 days (0..27), post visible = days 28..34 => 7 days
    expect(timeline).toHaveLength(28 + 7)
    expect(timeline[0].day).toBe(0)
    expect(timeline[timeline.length - 1].day).toBe(34)
    // strictly ascending by day
    for (let i = 1; i < timeline.length; i++) {
      expect(timeline[i].day).toBeGreaterThan(timeline[i - 1].day)
    }
  })

  it('shows only pre-cutover data before go-live', () => {
    const acct = generateAccount(0, 'healthy', 1)
    const timeline = reconcile(acct, 10)
    expect(timeline.every((p) => p.platform === 'beacon')).toBe(true)
    expect(timeline).toHaveLength(11) // days 0..10
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- src/adapters/reconcile.test.ts`
Expected: FAIL — cannot find module `./reconcile`.

- [ ] **Step 3: Write minimal implementation**

```ts
import { PerformancePoint } from '../domain/types'
import { SimulatedAccount } from '../sim/generator'
import { normalizeBeacon } from './beacon'
import { normalizeCascade } from './cascade'

// Joins a simulated account's two platform feeds into one canonical timeline,
// revealing post-cutover days only up to `currentDay` (the demo's clock).
export function reconcile(acct: SimulatedAccount, currentDay: number): PerformancePoint[] {
  const pre = acct.beaconRaw.map(normalizeBeacon).filter((p) => p.day <= currentDay)
  const post = acct.cascadeRaw.map(normalizeCascade).filter((p) => p.day <= currentDay)
  return [...pre, ...post].sort((a, b) => a.day - b.day)
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- src/adapters/reconcile.test.ts`
Expected: PASS (2 tests).

- [ ] **Step 5: Commit**

```bash
git add src/adapters/reconcile.ts src/adapters/reconcile.test.ts
git commit -m "feat: cross-platform timeline reconciliation"
```

---

### Task 7: Baseline helpers

**Files:**
- Create: `src/engine/baseline.ts`
- Test: `src/engine/baseline.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from 'vitest'
import { splitAtCutover, expectedSalesFor, sustainedDropDays } from './baseline'
import { PerformancePoint } from '../domain/types'

function pt(day: number, platform: 'beacon' | 'cascade', sales: number): PerformancePoint {
  return { advertiserId: 'a', day, platform, clicks: 100, orders: 4, sales, commission: 10 }
}

describe('baseline', () => {
  it('splits a timeline into pre and post by go-live day', () => {
    const tl = [pt(0, 'beacon', 100), pt(27, 'beacon', 100), pt(28, 'cascade', 100)]
    const { pre, post } = splitAtCutover(tl, 28)
    expect(pre).toHaveLength(2)
    expect(post).toHaveLength(1)
  })

  it('expectedSalesFor uses the same weekday from pre-cutover history', () => {
    // days 0 and 7 share weekday 0; expected for day 28 (weekday 0) is their mean
    const pre = [pt(0, 'beacon', 100), pt(7, 'beacon', 200), pt(1, 'beacon', 999)]
    expect(expectedSalesFor(pre, 28)).toBe(150)
  })

  it('falls back to overall pre mean when a weekday is unseen', () => {
    const pre = [pt(0, 'beacon', 100), pt(1, 'beacon', 300)]
    expect(expectedSalesFor(pre, 33)).toBe(200) // weekday 5 unseen -> overall mean
  })

  it('counts the longest run of days below the drop threshold', () => {
    const post = [pt(28, 'cascade', 50), pt(29, 'cascade', 50), pt(30, 'cascade', 95), pt(31, 'cascade', 40)]
    // expected 100, threshold 0.2 => below if sales < 80
    expect(sustainedDropDays(post, () => 100, 0.2)).toBe(2)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- src/engine/baseline.test.ts`
Expected: FAIL — cannot find module `./baseline`.

- [ ] **Step 3: Write minimal implementation**

```ts
import { PerformancePoint } from '../domain/types'

export function splitAtCutover(
  timeline: PerformancePoint[],
  goLiveDay: number,
): { pre: PerformancePoint[]; post: PerformancePoint[] } {
  return {
    pre: timeline.filter((p) => p.day < goLiveDay),
    post: timeline.filter((p) => p.day >= goLiveDay),
  }
}

function mean(xs: number[]): number {
  return xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0
}

// Expected sales for a target day, using same-weekday history, falling back to overall mean.
export function expectedSalesFor(pre: PerformancePoint[], targetDay: number): number {
  if (pre.length === 0) return 0
  const weekday = targetDay % 7
  const sameWeekday = pre.filter((p) => p.day % 7 === weekday).map((p) => p.sales)
  if (sameWeekday.length > 0) return mean(sameWeekday)
  return mean(pre.map((p) => p.sales))
}

// Longest consecutive run of post-cutover days whose sales fall below (1 - threshold) * expected.
export function sustainedDropDays(
  post: PerformancePoint[],
  expectedFn: (day: number) => number,
  threshold: number,
): number {
  let best = 0
  let run = 0
  for (const p of post) {
    const expected = expectedFn(p.day)
    if (expected > 0 && p.sales < expected * (1 - threshold)) {
      run++
      best = Math.max(best, run)
    } else {
      run = 0
    }
  }
  return best
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- src/engine/baseline.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add src/engine/baseline.ts src/engine/baseline.test.ts
git commit -m "feat: baseline + sustained-drop detection helpers"
```

---

### Task 8: Signal functions

**Files:**
- Create: `src/engine/signals.ts`
- Test: `src/engine/signals.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from 'vitest'
import { computeSignals } from './signals'
import { reconcile } from '../adapters/reconcile'
import { generateAccount } from '../sim/generator'

function signalsFor(scenario: Parameters<typeof generateAccount>[1]) {
  const acct = generateAccount(0, scenario, 3)
  const timeline = reconcile(acct, 55)
  return computeSignals(acct.advertiser, acct.facts, timeline)
}

describe('computeSignals', () => {
  it('flags a high-severity revenue signal for top-publisher-drop', () => {
    const s = signalsFor('top-publisher-drop').find((x) => x.kind === 'revenue')!
    expect(s.severity).toBeGreaterThan(0.4)
    expect(s.isArtifact).toBe(false)
  })

  it('flags trackingIntegrity when orders flatline but clicks continue', () => {
    const s = signalsFor('tracking-gap').find((x) => x.kind === 'trackingIntegrity')!
    expect(s.severity).toBeGreaterThan(0.5)
  })

  it('marks the conversion dip as an artifact when the attribution window changed', () => {
    const s = signalsFor('attribution-artifact').find((x) => x.kind === 'conversionRate')!
    expect(s.isArtifact).toBe(true)
  })

  it('flags catalogStatus when the feed did not import', () => {
    const s = signalsFor('feed-not-imported').find((x) => x.kind === 'catalogStatus')!
    expect(s.severity).toBeGreaterThan(0.5)
  })

  it('flags financialParity when commission rate doubled', () => {
    const s = signalsFor('commission-mismatch').find((x) => x.kind === 'financialParity')!
    expect(s.severity).toBeGreaterThan(0.5)
  })

  it('keeps all signals low-severity for a healthy account', () => {
    const signals = signalsFor('healthy')
    expect(signals.every((s) => s.severity < 0.3)).toBe(true)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- src/engine/signals.test.ts`
Expected: FAIL — cannot find module `./signals`.

- [ ] **Step 3: Write minimal implementation**

```ts
import { Advertiser, AccountFacts, PerformancePoint, Signal } from '../domain/types'
import { splitAtCutover, expectedSalesFor, sustainedDropDays } from './baseline'

const clamp01 = (x: number) => Math.max(0, Math.min(1, x))
const sum = (xs: number[]) => xs.reduce((s, x) => s + x, 0)
const mean = (xs: number[]) => (xs.length ? sum(xs) / xs.length : 0)

export function computeSignals(
  advertiser: Advertiser,
  facts: AccountFacts,
  timeline: PerformancePoint[],
): Signal[] {
  const { pre, post } = splitAtCutover(timeline, advertiser.goLiveDay)
  const expectedFn = (day: number) => expectedSalesFor(pre, day)
  const attributionChanged = facts.attributionWindowPostDays !== facts.attributionWindowPreDays

  if (post.length === 0) {
    // Pre-cutover: nothing has happened yet, everything healthy.
    return SIGNAL_KINDS.map((kind) => ({ kind, severity: 0, detail: 'Not yet migrated', isArtifact: false }))
  }

  // Revenue: sustained drop vs same-weekday baseline.
  const dropDays = sustainedDropDays(post, expectedFn, 0.15)
  const postSalesMean = mean(post.map((p) => p.sales))
  const expectedMean = mean(post.map((p) => expectedFn(p.day)))
  const dropPct = expectedMean > 0 ? clamp01(1 - postSalesMean / expectedMean) : 0
  const revenueSev = dropDays >= 3 ? clamp01((dropPct - 0.1) / 0.5) : clamp01(dropPct - 0.1)
  const revenue: Signal = {
    kind: 'revenue',
    severity: attributionChanged ? revenueSev * 0.3 : revenueSev,
    detail: `Revenue ${Math.round(dropPct * 100)}% below expected for ${dropDays} day(s)`,
    isArtifact: attributionChanged && dropDays > 0,
  }

  // Conversion rate: did orders/clicks fall post-cutover?
  const preCvr = mean(pre.map((p) => (p.clicks ? p.orders / p.clicks : 0)))
  const postCvr = mean(post.map((p) => (p.clicks ? p.orders / p.clicks : 0)))
  const cvrDrop = preCvr > 0 ? clamp01(1 - postCvr / preCvr) : 0
  const conversionRate: Signal = {
    kind: 'conversionRate',
    severity: attributionChanged ? cvrDrop * 0.2 : clamp01(cvrDrop - 0.1),
    detail: attributionChanged
      ? `Conversion down ${Math.round(cvrDrop * 100)}% — attribution window changed ${facts.attributionWindowPreDays}d→${facts.attributionWindowPostDays}d`
      : `Conversion rate down ${Math.round(cvrDrop * 100)}%`,
    isArtifact: attributionChanged,
  }

  // Traffic: did clicks fall?
  const preClicks = mean(pre.map((p) => p.clicks))
  const postClicks = mean(post.map((p) => p.clicks))
  const clickDrop = preClicks > 0 ? clamp01(1 - postClicks / preClicks) : 0
  const traffic: Signal = {
    kind: 'traffic',
    severity: clamp01(clickDrop - 0.1),
    detail: `Click volume ${Math.round(clickDrop * 100)}% vs baseline`,
    isArtifact: false,
  }

  // Tracking integrity: clicks healthy but orders collapsed => tag not firing.
  const ordersHealthy = postCvr / (preCvr || 1)
  const tracking: Signal = {
    kind: 'trackingIntegrity',
    severity: clickDrop < 0.2 && ordersHealthy < 0.3 ? clamp01(1 - ordersHealthy) : 0,
    detail: clickDrop < 0.2 && ordersHealthy < 0.3
      ? 'Clicks flowing but conversions flatlined — tracking tag likely not firing'
      : 'Tracking nominal',
    isArtifact: false,
  }

  // Partner participation: revenue share of non-migrated partners.
  const lostShare = facts.partners.filter((p) => !p.migrated).reduce((s, p) => s + p.revenueShare, 0)
  const partnerParticipation: Signal = {
    kind: 'partnerParticipation',
    severity: clamp01(lostShare * 1.5),
    detail: lostShare > 0
      ? `${facts.partners.filter((p) => !p.migrated).map((p) => p.name).join(', ')} (${Math.round(lostShare * 100)}% of revenue) not migrated`
      : 'All partners migrated',
    isArtifact: false,
  }

  // Financial parity: commission-rate mismatch pre vs post.
  const rateDelta = facts.commissionRatePre > 0
    ? Math.abs(facts.commissionRatePost - facts.commissionRatePre) / facts.commissionRatePre
    : 0
  const financialParity: Signal = {
    kind: 'financialParity',
    severity: clamp01(rateDelta),
    detail: rateDelta > 0.05
      ? `Commission rate changed ${Math.round(facts.commissionRatePre * 100)}%→${Math.round(facts.commissionRatePost * 100)}%`
      : 'Commission rules match',
    isArtifact: false,
  }

  // Catalog: feed missing post-migration.
  const catalogStatus: Signal = {
    kind: 'catalogStatus',
    severity: facts.catalogItemCountPost === 0 ? 0.8 : 0,
    detail: facts.catalogItemCountPost === 0
      ? 'Product feed did not import (0 items live)'
      : `${facts.catalogItemCountPost} items live`,
    isArtifact: false,
  }

  return [revenue, conversionRate, traffic, tracking, partnerParticipation, financialParity, catalogStatus]
}

const SIGNAL_KINDS = [
  'revenue', 'conversionRate', 'traffic', 'partnerParticipation',
  'trackingIntegrity', 'financialParity', 'catalogStatus',
] as const
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- src/engine/signals.test.ts`
Expected: PASS (6 tests).

- [ ] **Step 5: Commit**

```bash
git add src/engine/signals.ts src/engine/signals.test.ts
git commit -m "feat: per-signal diagnosis with artifact detection"
```

---

### Task 9: Scoring

**Files:**
- Create: `src/engine/score.ts`
- Test: `src/engine/score.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from 'vitest'
import { scoreFromSignals, statusFromScore } from './score'
import { Signal } from '../domain/types'

function sig(kind: Signal['kind'], severity: number, isArtifact = false): Signal {
  return { kind, severity, detail: '', isArtifact }
}

describe('scoring', () => {
  it('returns 100 and healthy when all signals are clean', () => {
    const signals = (['revenue', 'conversionRate', 'traffic', 'partnerParticipation', 'trackingIntegrity', 'financialParity', 'catalogStatus'] as const).map((k) => sig(k, 0))
    const { score, status } = scoreFromSignals(signals)
    expect(score).toBe(100)
    expect(status).toBe('healthy')
  })

  it('drives score down and status to critical for a severe revenue loss', () => {
    const signals = [sig('revenue', 1)]
    const { score, status } = scoreFromSignals(signals)
    expect(score).toBeLessThan(65)
    expect(status).toBe('critical')
  })

  it('ignores artifact signals when scoring', () => {
    const real = scoreFromSignals([sig('conversionRate', 1, true)])
    expect(real.score).toBe(100)
  })

  it('maps scores to status tiers', () => {
    expect(statusFromScore(90)).toBe('healthy')
    expect(statusFromScore(70)).toBe('watch')
    expect(statusFromScore(50)).toBe('at-risk')
    expect(statusFromScore(30)).toBe('critical')
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- src/engine/score.test.ts`
Expected: FAIL — cannot find module `./score`.

- [ ] **Step 3: Write minimal implementation**

```ts
import {
  Advertiser, AccountFacts, PerformancePoint, Signal, Diagnosis, HealthStatus, HealthScore, AccountAssessment,
} from '../domain/types'
import { computeSignals } from './signals'
import { recommendFor } from './recommend'

const WEIGHTS: Record<Signal['kind'], number> = {
  revenue: 40,
  conversionRate: 25,
  trackingIntegrity: 15,
  partnerParticipation: 10,
  financialParity: 5,
  catalogStatus: 5,
  traffic: 10,
}

export function scoreFromSignals(signals: Signal[]): { score: number; status: HealthStatus } {
  let penalty = 0
  for (const s of signals) {
    if (s.isArtifact) continue
    penalty += s.severity * WEIGHTS[s.kind]
  }
  const score = Math.max(0, Math.round(100 - penalty))
  return { score, status: statusFromScore(score) }
}

export function statusFromScore(score: number): HealthStatus {
  if (score >= 85) return 'healthy'
  if (score >= 65) return 'watch'
  if (score >= 40) return 'at-risk'
  return 'critical'
}

function rootCause(signals: Signal[]): Signal | null {
  const real = signals.filter((s) => !s.isArtifact && s.severity > 0.1)
  if (real.length === 0) return null
  return real.reduce((a, b) => (b.severity > a.severity ? b : a))
}

export function assess(
  advertiser: Advertiser,
  facts: AccountFacts,
  timeline: PerformancePoint[],
): AccountAssessment {
  const signals = computeSignals(advertiser, facts, timeline)
  const { score, status } = scoreFromSignals(signals)
  const diagnosis: Diagnosis = { signals, rootCause: rootCause(signals) }
  const health: HealthScore = {
    advertiserId: advertiser.id,
    score,
    status,
    dollarsAtRisk: Math.round((advertiser.contractValue * (100 - score)) / 100),
  }
  return {
    advertiser,
    facts,
    timeline,
    diagnosis,
    health,
    recommendation: diagnosis.rootCause ? recommendFor(diagnosis.rootCause) : null,
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- src/engine/score.test.ts`
Expected: PASS (4 tests). (Imports `recommend` — created next task; if running before Task 10, temporarily expect a module error only on `assess`, not `scoreFromSignals`.)

- [ ] **Step 5: Commit**

```bash
git add src/engine/score.ts src/engine/score.test.ts
git commit -m "feat: health scoring, status tiers, and assessment assembly"
```

---

### Task 10: Recommendation rules

**Files:**
- Create: `src/engine/recommend.ts`
- Test: `src/engine/recommend.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from 'vitest'
import { recommendFor } from './recommend'
import { Signal } from '../domain/types'

describe('recommendFor', () => {
  it('gives a tracking-specific action and talking point', () => {
    const rec = recommendFor({ kind: 'trackingIntegrity', severity: 0.9, detail: 'tag down', isArtifact: false })
    expect(rec.action.toLowerCase()).toContain('tracking')
    expect(rec.talkingPoint.length).toBeGreaterThan(10)
  })

  it('covers every signal kind', () => {
    const kinds: Signal['kind'][] = ['revenue', 'conversionRate', 'traffic', 'partnerParticipation', 'trackingIntegrity', 'financialParity', 'catalogStatus']
    for (const kind of kinds) {
      const rec = recommendFor({ kind, severity: 0.9, detail: 'x', isArtifact: false })
      expect(rec.action.length).toBeGreaterThan(0)
    }
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- src/engine/recommend.test.ts`
Expected: FAIL — cannot find module `./recommend`.

- [ ] **Step 3: Write minimal implementation**

```ts
import { Signal, SignalKind, Recommendation } from '../domain/types'

const PLAYBOOK: Record<SignalKind, Recommendation> = {
  trackingIntegrity: {
    action: 'Re-validate the Cascade tracking tag and event firing; restore conversion capture today.',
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- src/engine/recommend.test.ts`
Expected: PASS (2 tests). Also re-run Task 9: `npm run test -- src/engine/score.test.ts` → PASS.

- [ ] **Step 5: Commit**

```bash
git add src/engine/recommend.ts src/engine/recommend.test.ts
git commit -m "feat: AM playbook recommendation rules"
```

---

### Task 11: Pipeline orchestration

**Files:**
- Create: `src/app/pipeline.ts`
- Test: `src/app/pipeline.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from 'vitest'
import { assessPortfolio } from './pipeline'
import { generatePortfolio } from '../sim/generator'

describe('assessPortfolio', () => {
  it('produces one assessment per account', () => {
    const sim = generatePortfolio(10, 7)
    const assessments = assessPortfolio(sim, 55)
    expect(assessments).toHaveLength(10)
  })

  it('all accounts look healthy on the day before cutover', () => {
    const sim = generatePortfolio(10, 7)
    const assessments = assessPortfolio(sim, 27)
    expect(assessments.every((a) => a.health.status === 'healthy')).toBe(true)
  })

  it('surfaces at least one at-risk/critical account after full cutover', () => {
    const sim = generatePortfolio(20, 7)
    const assessments = assessPortfolio(sim, 55)
    const risky = assessments.filter((a) => a.health.status === 'at-risk' || a.health.status === 'critical')
    expect(risky.length).toBeGreaterThan(0)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- src/app/pipeline.test.ts`
Expected: FAIL — cannot find module `./pipeline`.

- [ ] **Step 3: Write minimal implementation**

```ts
import { AccountAssessment } from '../domain/types'
import { SimulatedAccount } from '../sim/generator'
import { reconcile } from '../adapters/reconcile'
import { assess } from '../engine/score'

// Runs the full sim -> adapters -> engine path for every account at a given clock day.
export function assessPortfolio(sim: SimulatedAccount[], currentDay: number): AccountAssessment[] {
  return sim.map((acct) => {
    const timeline = reconcile(acct, currentDay)
    return assess(acct.advertiser, acct.facts, timeline)
  })
}

export function sortByRisk(assessments: AccountAssessment[]): AccountAssessment[] {
  return [...assessments].sort((a, b) => b.health.dollarsAtRisk - a.health.dollarsAtRisk)
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- src/app/pipeline.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add src/app/pipeline.ts src/app/pipeline.test.ts
git commit -m "feat: portfolio assessment pipeline + risk sort"
```

---

### Task 12: App store / time machine

**Files:**
- Create: `src/app/store.tsx`
- Test: `src/app/store.test.tsx`

- [ ] **Step 1: Write the failing test**

```tsx
import { describe, it, expect } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { DashboardProvider, useDashboard } from './store'
import { TIMELINE_DAYS } from '../domain/types'

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <DashboardProvider seed={7} count={20}>{children}</DashboardProvider>
)

describe('dashboard store', () => {
  it('starts at the cutover day with assessments loaded', () => {
    const { result } = renderHook(() => useDashboard(), { wrapper })
    expect(result.current.currentDay).toBe(28)
    expect(result.current.assessments.length).toBe(20)
  })

  it('advancing the clock reveals more post-cutover data', () => {
    const { result } = renderHook(() => useDashboard(), { wrapper })
    act(() => result.current.advanceDay())
    expect(result.current.currentDay).toBe(29)
  })

  it('does not advance past the timeline end', () => {
    const { result } = renderHook(() => useDashboard(), { wrapper })
    act(() => {
      for (let i = 0; i < TIMELINE_DAYS + 5; i++) result.current.advanceDay()
    })
    expect(result.current.currentDay).toBe(TIMELINE_DAYS - 1)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- src/app/store.test.tsx`
Expected: FAIL — cannot find module `./store`.

- [ ] **Step 3: Write minimal implementation**

```tsx
import { createContext, useContext, useMemo, useState, ReactNode } from 'react'
import { AccountAssessment, TIMELINE_DAYS, DEFAULT_GO_LIVE_DAY } from '../domain/types'
import { generatePortfolio, SimulatedAccount } from '../sim/generator'
import { assessPortfolio } from './pipeline'

interface DashboardState {
  currentDay: number
  assessments: AccountAssessment[]
  selectedId: string | null
  advanceDay: () => void
  reset: () => void
  select: (id: string | null) => void
}

const Ctx = createContext<DashboardState | null>(null)

export function DashboardProvider({
  children, seed = 7, count = 40,
}: { children: ReactNode; seed?: number; count?: number }) {
  const sim = useMemo<SimulatedAccount[]>(() => generatePortfolio(count, seed), [count, seed])
  const [currentDay, setCurrentDay] = useState(DEFAULT_GO_LIVE_DAY)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const assessments = useMemo(() => assessPortfolio(sim, currentDay), [sim, currentDay])

  const value: DashboardState = {
    currentDay,
    assessments,
    selectedId,
    advanceDay: () => setCurrentDay((d) => Math.min(TIMELINE_DAYS - 1, d + 1)),
    reset: () => setCurrentDay(DEFAULT_GO_LIVE_DAY),
    select: setSelectedId,
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useDashboard(): DashboardState {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useDashboard must be used within DashboardProvider')
  return ctx
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- src/app/store.test.tsx`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add src/app/store.tsx src/app/store.test.tsx
git commit -m "feat: dashboard store with time-machine clock"
```

---

### Task 13: Portfolio board + at-risk queue

**Files:**
- Create: `src/ui/PortfolioBoard.tsx`, `src/ui/AtRiskQueue.tsx`
- Test: `src/ui/PortfolioBoard.test.tsx`

- [ ] **Step 1: Write the failing test**

```tsx
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { PortfolioBoard } from './PortfolioBoard'
import { DashboardProvider } from '../app/store'

describe('PortfolioBoard', () => {
  it('renders a headline $-at-risk figure and one tile per account', () => {
    render(
      <DashboardProvider seed={7} count={12}>
        <PortfolioBoard />
      </DashboardProvider>,
    )
    expect(screen.getByText(/at risk/i)).toBeInTheDocument()
    expect(screen.getAllByTestId('account-tile')).toHaveLength(12)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- src/ui/PortfolioBoard.test.tsx`
Expected: FAIL — cannot find module `./PortfolioBoard`.

- [ ] **Step 3: Write minimal implementation**

`src/ui/PortfolioBoard.tsx`:
```tsx
import { useDashboard } from '../app/store'
import { HealthStatus } from '../domain/types'

const STATUS_COLOR: Record<HealthStatus, string> = {
  healthy: 'bg-emerald-500',
  watch: 'bg-amber-400',
  'at-risk': 'bg-orange-500',
  critical: 'bg-red-600',
}

const fmt = (n: number) => `$${Math.round(n).toLocaleString()}`

export function PortfolioBoard() {
  const { assessments, select } = useDashboard()
  const totalAtRisk = assessments.reduce((s, a) => s + a.health.dollarsAtRisk, 0)

  return (
    <section className="p-4">
      <div className="mb-4">
        <div className="text-sm uppercase tracking-wide text-slate-500">Total revenue at risk</div>
        <div className="text-3xl font-bold text-red-600">{fmt(totalAtRisk)}</div>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
        {assessments.map((a) => (
          <button
            key={a.advertiser.id}
            data-testid="account-tile"
            onClick={() => select(a.advertiser.id)}
            className="rounded-lg border border-slate-200 p-3 text-left hover:border-slate-400"
          >
            <div className={`mb-2 h-2 w-full rounded ${STATUS_COLOR[a.health.status]}`} />
            <div className="truncate text-sm font-medium">{a.advertiser.name}</div>
            <div className="text-xs text-slate-500">{a.health.status} · {a.health.score}</div>
          </button>
        ))}
      </div>
    </section>
  )
}
```

`src/ui/AtRiskQueue.tsx`:
```tsx
import { useDashboard } from '../app/store'
import { sortByRisk } from '../app/pipeline'

const fmt = (n: number) => `$${Math.round(n).toLocaleString()}`

export function AtRiskQueue() {
  const { assessments, select } = useDashboard()
  const risky = sortByRisk(assessments).filter((a) => a.health.status !== 'healthy')

  return (
    <section className="p-4">
      <h2 className="mb-2 text-lg font-semibold">At-risk queue</h2>
      {risky.length === 0 && <p className="text-sm text-slate-500">All accounts healthy.</p>}
      <ul className="divide-y divide-slate-100">
        {risky.map((a) => (
          <li key={a.advertiser.id}>
            <button onClick={() => select(a.advertiser.id)} className="flex w-full justify-between py-2 text-left hover:bg-slate-50">
              <span>
                <span className="font-medium">{a.advertiser.name}</span>
                <span className="ml-2 text-xs uppercase text-slate-500">{a.health.status}</span>
                <div className="text-xs text-slate-500">{a.diagnosis.rootCause?.detail ?? ''}</div>
              </span>
              <span className="font-semibold text-red-600">{fmt(a.health.dollarsAtRisk)}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- src/ui/PortfolioBoard.test.tsx`
Expected: PASS (1 test).

- [ ] **Step 5: Commit**

```bash
git add src/ui/PortfolioBoard.tsx src/ui/AtRiskQueue.tsx src/ui/PortfolioBoard.test.tsx
git commit -m "feat: portfolio board + at-risk queue"
```

---

### Task 14: Account drill-down + playbook panel

**Files:**
- Create: `src/ui/AccountDrilldown.tsx`, `src/ui/PlaybookPanel.tsx`
- Test: `src/ui/AccountDrilldown.test.tsx`

- [ ] **Step 1: Write the failing test**

```tsx
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { AccountAssessment } from '../domain/types'
import { PlaybookPanel } from './PlaybookPanel'

const rec = { action: 'Re-validate the tracking tag.', talkingPoint: 'We caught it early.' }

describe('PlaybookPanel', () => {
  it('shows the recommended action and talking point', () => {
    render(<PlaybookPanel recommendation={rec} rootCauseDetail="tag down" />)
    expect(screen.getByText(/Re-validate the tracking tag/)).toBeInTheDocument()
    expect(screen.getByText(/We caught it early/)).toBeInTheDocument()
  })

  it('shows a healthy message when there is no recommendation', () => {
    render(<PlaybookPanel recommendation={null} rootCauseDetail={null} />)
    expect(screen.getByText(/no action needed/i)).toBeInTheDocument()
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- src/ui/AccountDrilldown.test.tsx`
Expected: FAIL — cannot find module `./PlaybookPanel`.

- [ ] **Step 3: Write minimal implementations**

`src/ui/PlaybookPanel.tsx`:
```tsx
import { Recommendation } from '../domain/types'

export function PlaybookPanel({
  recommendation, rootCauseDetail,
}: { recommendation: Recommendation | null; rootCauseDetail: string | null }) {
  if (!recommendation) {
    return <div className="rounded-lg bg-emerald-50 p-4 text-emerald-800">Healthy — no action needed.</div>
  }
  return (
    <div className="rounded-lg border border-slate-200 p-4">
      <h3 className="mb-1 text-sm font-semibold uppercase tracking-wide text-slate-500">Root cause</h3>
      <p className="mb-3 text-sm">{rootCauseDetail}</p>
      <h3 className="mb-1 text-sm font-semibold uppercase tracking-wide text-slate-500">Recommended action</h3>
      <p className="mb-3 text-sm font-medium">{recommendation.action}</p>
      <h3 className="mb-1 text-sm font-semibold uppercase tracking-wide text-slate-500">Client talking point</h3>
      <p className="rounded bg-slate-50 p-2 text-sm italic">{recommendation.talkingPoint}</p>
    </div>
  )
}
```

`src/ui/AccountDrilldown.tsx`:
```tsx
import { LineChart, Line, XAxis, YAxis, Tooltip, ReferenceLine, ResponsiveContainer, Legend } from 'recharts'
import { AccountAssessment } from '../domain/types'
import { PlaybookPanel } from './PlaybookPanel'

export function AccountDrilldown({ assessment }: { assessment: AccountAssessment }) {
  const data = assessment.timeline.map((p) => ({
    day: p.day,
    sales: p.sales,
    platform: p.platform,
  }))

  return (
    <div className="space-y-4 p-4">
      <div>
        <h2 className="text-xl font-bold">{assessment.advertiser.name}</h2>
        <div className="text-sm text-slate-500">
          AM: {assessment.advertiser.amOwner} · Health {assessment.health.score} · At risk{' '}
          <span className="font-semibold text-red-600">${assessment.health.dollarsAtRisk.toLocaleString()}</span>
        </div>
      </div>

      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data}>
            <XAxis dataKey="day" />
            <YAxis />
            <Tooltip />
            <Legend />
            <ReferenceLine x={assessment.advertiser.goLiveDay} stroke="#dc2626" label="cutover" />
            <Line type="monotone" dataKey="sales" stroke="#2563eb" dot={false} name="Daily sales" />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="grid gap-2 md:grid-cols-2">
        {assessment.diagnosis.signals
          .filter((s) => s.severity > 0.05 || s.isArtifact)
          .map((s) => (
            <div key={s.kind} className={`rounded border p-2 text-sm ${s.isArtifact ? 'border-sky-200 bg-sky-50' : 'border-slate-200'}`}>
              <div className="font-medium">{s.kind}{s.isArtifact ? ' (measurement artifact — not a real loss)' : ''}</div>
              <div className="text-slate-600">{s.detail}</div>
            </div>
          ))}
      </div>

      <PlaybookPanel
        recommendation={assessment.recommendation}
        rootCauseDetail={assessment.diagnosis.rootCause?.detail ?? null}
      />
    </div>
  )
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- src/ui/AccountDrilldown.test.tsx`
Expected: PASS (2 tests).

- [ ] **Step 5: Commit**

```bash
git add src/ui/AccountDrilldown.tsx src/ui/PlaybookPanel.tsx src/ui/AccountDrilldown.test.tsx
git commit -m "feat: account drill-down chart + AM playbook panel"
```

---

### Task 15: Demo controls + App composition

**Files:**
- Create: `src/ui/DemoControls.tsx`
- Modify: `src/App.tsx`, `src/main.tsx`

- [ ] **Step 1: Write the DemoControls component**

`src/ui/DemoControls.tsx`:
```tsx
import { useDashboard } from '../app/store'

export function DemoControls() {
  const { currentDay, advanceDay, reset } = useDashboard()
  const dayIntoMigration = Math.max(0, currentDay - 28)
  return (
    <div className="flex items-center gap-3 border-b border-slate-200 bg-white p-3">
      <span className="text-sm font-medium">Migration day +{dayIntoMigration}</span>
      <button onClick={advanceDay} className="rounded bg-blue-600 px-3 py-1 text-sm font-medium text-white hover:bg-blue-700">
        Advance day ▶
      </button>
      <button onClick={reset} className="rounded border border-slate-300 px-3 py-1 text-sm">
        Reset
      </button>
    </div>
  )
}
```

- [ ] **Step 2: Compose the App**

Replace `src/App.tsx`:
```tsx
import { DashboardProvider, useDashboard } from './app/store'
import { DemoControls } from './ui/DemoControls'
import { PortfolioBoard } from './ui/PortfolioBoard'
import { AtRiskQueue } from './ui/AtRiskQueue'
import { AccountDrilldown } from './ui/AccountDrilldown'

function Dashboard() {
  const { assessments, selectedId } = useDashboard()
  const selected = assessments.find((a) => a.advertiser.id === selectedId) ?? null
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-slate-900 p-4 text-white">
        <h1 className="text-lg font-bold">Migration Health Command Center</h1>
        <p className="text-xs text-slate-300">Beacon × Cascade migration · synthetic demo data</p>
      </header>
      <DemoControls />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <PortfolioBoard />
          {selected && <AccountDrilldown assessment={selected} />}
        </div>
        <aside className="border-l border-slate-200 bg-white">
          <AtRiskQueue />
        </aside>
      </div>
    </div>
  )
}

export default function App() {
  return (
    <DashboardProvider seed={7} count={48}>
      <Dashboard />
    </DashboardProvider>
  )
}
```

Ensure `src/main.tsx` imports `./index.css` (Vite's template already does; add it if missing):
```tsx
import './index.css'
```

- [ ] **Step 3: Run the full test suite**

Run: `npm run test`
Expected: PASS — all suites green.

- [ ] **Step 4: Manually verify the demo**

Run: `npm run dev`
Expected: dev server starts. Open the URL and confirm:
- The portfolio board renders ~48 tiles with a headline $-at-risk figure.
- "Advance day ▶" increments "Migration day +N" and tiles shift toward at-risk/critical.
- Clicking an at-risk tile opens the drill-down with a pre/post chart, a red cutover line, signal cards, and an AM playbook.
- An `attribution-artifact` account shows a sky-blue "measurement artifact — not a real loss" card and stays healthier than a real-loss account.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: demo controls + full dashboard composition"
```

---

## Self-Review

**Spec coverage:**
- Synthetic generator → Task 4. ✅
- Two-platform normalization / reconciliation → Tasks 5–6. ✅
- Explainable anomaly detection + scoring → Tasks 7–9. ✅
- Status tiers + $-at-risk prioritization → Task 9 (`statusFromScore`, `dollarsAtRisk`). ✅
- All seven failure modes (incl. attribution artifact) → Tasks 3–4, detection in Task 8. ✅
- AM playbook → Task 10. ✅
- Dashboard: portfolio board, at-risk queue, drill-down, playbook, demo controls → Tasks 13–15. ✅
- "Simulate live" time machine → Task 12. ✅
- TDD on engine + adapters → Tasks 5–11. ✅

**Type consistency:** `AccountAssessment`, `Signal`, `HealthScore`, `AccountFacts`, `PerformancePoint` defined once in Task 1 and used consistently. `assess()` (Task 9) consumes `computeSignals()` (Task 8) and `recommendFor()` (Task 10); `assessPortfolio()` (Task 11) consumes `reconcile()` (Task 6) + `assess()`. Field names (`dollarsAtRisk`, `rootCause`, `isArtifact`, `migrated`, `revenueShare`) match across tasks.

**Note on task order:** Task 9 (`score.ts`) imports Task 10 (`recommend.ts`). Implement `recommend.ts` before running `assess()`-level assertions, or run the two tasks' tests together after Task 10. The plan calls this out in Task 9 Step 4 and Task 10 Step 4.

**Placeholder scan:** No TBDs; every code step contains complete code; every test step contains real assertions.

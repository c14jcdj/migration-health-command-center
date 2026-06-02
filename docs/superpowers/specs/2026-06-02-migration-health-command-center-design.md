# Migration Health Command Center — Design

**Date:** 2026-06-02
**Status:** Approved design, ready for implementation planning
**Author:** (Rakuten engineer) + Claude

## Context

On 2026-04-28 Rakuten International and impact.com announced a strategic alliance making
impact.com Rakuten's *exclusive technology platform*. Rakuten's affiliate advertiser clients
are migrating onto impact.com's rails; Rakuten retains client-facing account management,
managed services, and performance intelligence.

The single biggest threat to Rakuten's book of business during this migration is **client
churn**: at each cutover, tracking can break, top publishers can fail to migrate, and
commission rules can land wrong — and the first signal is usually an angry client call, by
which point revenue (and often the account) is already leaving.

This app is a demo-able prototype built by one engineer on **synthetic data** to prove value
to Rakuten leadership. It strengthens what the alliance leaves Rakuten to own (account
management / managed services) rather than competing with impact.com's platform.

## Purpose

An early-warning system that watches every migrating advertiser account, compares performance
before vs. after cutover on an apples-to-apples basis, detects silent degradation *before the
client notices*, and gives each account manager a ranked, dollar-valued at-risk queue with a
root-cause diagnosis and a recommended action.

## Scope

**In scope (demo):**
- Synthetic data generator (two platform shapes, timeline spanning each account's cutover)
- Two-platform normalization / reconciliation layer
- Anomaly detection + health scoring engine (explainable)
- Dashboard: portfolio board → at-risk queue → account drill-down → AM playbook
- "Simulate live" controls (advance time, inject failures on stage)

**Out of scope (YAGNI for the demo):**
- Real authentication, multi-user, persistent backend
- Real API integration (architecture leaves a clean seam for it)
- Cash Back incrementality scoring (Option B; lives on a roadmap slide, not in the build)

## Architecture

Fully client-side: **Vite + React + TypeScript + Tailwind + Recharts**. Synthetic data is
generated in-browser from a deterministic seed, so the demo runs by opening the page with zero
infra.

Modules are deliberately separated so the synthetic adapters can be swapped for real API
clients without touching the engine or UI ("swap the adapter and it's production"):

- **`domain`** — pure canonical types: `Advertiser`, `Partner`, `PerformancePoint`, `Signal`,
  `Diagnosis`, `Recommendation`, `HealthScore`. No platform specifics.
- **`adapters`** — `RakutenAdapter` + `ImpactAdapter`, each mapping a platform's raw shape →
  canonical records. Demo: fed by the simulator. Prod: would wrap Rakuten Advanced Reports /
  impact.com Brand APIs. This reconciliation is the architectural centerpiece — it makes a
  valid pre/post comparison possible across two platforms with different metric definitions,
  attribution windows, and partner IDs.
- **`simulator`** — generates realistic per-platform raw data across each account's timeline,
  with injectable failure modes. Deterministic (seeded).
- **`engine`** — baseline modeling, anomaly detection, signal-level diagnosis, health scoring,
  recommendation rules.
- **`ui`** — dashboard views.
- **`app`** — wiring + demo "time machine" / failure injectors.

## Data flow

1. Simulator produces per-platform raw records.
2. Adapters normalize each platform's raw records → canonical records.
3. Reconciliation joins each advertiser's *pre* (Rakuten) and *post* (impact.com) data into one
   unified timeline around the cutover date.
4. Engine computes baseline, anomalies, and per-signal diagnoses.
5. Scoring produces a health score + status + $-at-risk.
6. UI renders portfolio board, at-risk queue, drill-down, and playbook.
7. Demo controls advance the clock and inject failures live.

## Canonical data model (maps 1:1 to real sources)

Each field is modeled synthetically but maps to a real production source, so the demo can claim
provenance for every column:

| Domain | Fields | Real source (production) |
|---|---|---|
| Account registry & migration state | advertiser id, name, tier/value, AM owner, migration status, go-live date | Internal Rakuten CRM + migration ops tracker |
| Pre-migration performance (baseline) | daily clicks, orders, sales/GMV, commission, AOV, conv. rate, EPC | Rakuten Advanced Reports API |
| Post-migration performance (actual) | same metrics, same grain, post-cutover | impact.com Brand API (reporting/exports) |
| Partner/publisher participation | active publishers, top-partner concentration, migrated flag | Rakuten reports → impact.com partner data |
| Tracking/link integrity | tag firing status, tracking-gap windows, event flow | Rakuten Events API (near-real-time) + impact.com tracking |
| Catalog/product feeds | feed present, item count, freshness | Product Search / catalog APIs (both) |
| Financials/payout parity | commission rules, payouts, locking periods, discrepancies | impact.com financials API; Rakuten financials |
| Program config parity | commission rates, offers, terms (before vs. after) | Advertisers API (both) |
| Business context | contract value, renewal date, support tickets | Internal CRM + support |

## Scoring & detection model

- **Baseline:** pre-migration 28-day trailing window with day-of-week seasonality.
- **Detection:** compare post-cutover actuals against the expected band (seasonal mean ± k·σ);
  flag only *sustained* deviations (e.g., below band ≥3 consecutive days) to suppress
  single-day noise.
- **Explainability:** every flag carries a human-readable reason. No black box.
- **Health score** = weighted composite of signals, each producing its own diagnosis:
  revenue delta, conversion-rate delta, traffic delta, top-partner participation, tracking
  integrity, financial/config parity, catalog/feed status.
- **Status tiers:** Healthy / Watch / At-Risk / Critical.
- **Prioritization:** at-risk queue sorted by **$-at-risk** = status severity × account contract
  value, so AMs work the biggest dollars first.

## Failure modes (simulator) — the demo's drama

1. **Top publisher didn't migrate** → revenue concentration cliff.
2. **Tracking tag not firing post-cutover** → conversions flatline while clicks continue.
3. **Commission rule mismatch** → payouts wrong, partner pulls back.
4. **Product feed didn't import** → certain partners can't promote.
5. **Attribution-window change** → an *apparent* dip that's a measurement artifact; the tool
   correctly flags it as "not a real loss." (Headline wow-moment: distinguishing real damage
   from measurement noise.)
6. **Gradual decay vs. sudden cliff** → exercises the sustained-deviation logic.

## AM playbook (recommendations)

Rule-based mapping from detected root cause → recommended action + draft client talking point.
Example: *"Publisher X (32% of revenue) inactive since cutover → Action: reconnect tracking link
& confirm partner migration. Talking point: 'We proactively caught a tracking gap affecting your
top partner and are restoring it today.'"*

## UI views

1. **Portfolio board** — all migrating accounts color-coded by status; total $-at-risk headline;
   migration progress.
2. **At-risk queue** — ranked list; each row shows account, status, $-at-risk, one-line root
   cause.
3. **Account drill-down** — pre/post performance chart with cutover marked; contributing signals;
   diagnosis.
4. **AM playbook panel** — recommended action + talking points for the selected account.
5. **Demo controls** — advance time, inject a failure, watch the board react live.

## Testing

- **TDD on the engine:** deterministic synthetic inputs → known scores/diagnoses.
- **TDD on adapters/reconciliation:** the part that must be provably correct (the cross-platform
  join).
- UI tested lightly.

## Demo narrative (pitch)

Open on a calm portfolio board. Advance the clock to a cutover; inject the top-publisher failure;
the board flips an account to Critical with a clear $-at-risk number; drill in to show the
pre/post cliff and the diagnosis; show the AM playbook. Then inject the attribution-window
artifact and show the tool *declining* to raise a false alarm — proving it's intelligent, not a
naive threshold. Close on the dollar value of accounts saved.

## Open questions / future work

- Real API integration via the adapter seam (replace simulator with Rakuten/impact.com clients).
- Option B: fold Cash Back incrementality signals in as a "why" layer (the data moat).
- Persistence + multi-user + auth if it graduates from demo to internal tool.

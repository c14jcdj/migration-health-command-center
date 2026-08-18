# Migration Health Command Center

An early-warning system that protects revenue during the **Beacon Partners → Cascade platform migration**.

> **Demo project · synthetic data · fictional companies.** Everything here runs on deterministic, generated data — no real customer or platform data is used or required. Beacon Partners, Cascade, and every retailer and publisher named in the app are fictional; any resemblance to real companies is coincidental.

## Why this exists

Beacon Partners, an affiliate marketing agency, is retiring its legacy in-house platform and migrating its advertiser accounts onto **Cascade**, a third-party partnership platform. Beacon keeps what it has always owned: **client-facing account management and managed services**.

The biggest threat to that book of business during the migration is **silent churn**. At each cutover, tracking can break, a top publisher can fail to migrate, a product feed can fail to import, or commission rules can land wrong — and the first anyone usually hears of it is an angry client call, by which point the revenue (and often the account) is already leaving.

This tool watches every migrating account, compares performance **before vs. after cutover** on an apples-to-apples basis, and surfaces accounts that are silently degrading **before the client notices** — as a ranked, dollar-valued at-risk queue with a root-cause diagnosis and a recommended action for the account manager.

It does **not** compete with Cascade's platform. It makes Beacon's account teams the reason clients stay through the transition.

## What it does

- **Detects post-cutover degradation** using a same-weekday baseline and sustained-drop detection (not naive day-over-day thresholds).
- **Diagnoses the root cause** across seven signals: revenue, conversion rate, traffic, partner participation, tracking integrity, financial parity, and catalog status.
- **Distinguishes real losses from measurement artifacts.** When an apparent dip is explained by an attribution-window change, the tool flags it as *not a real loss* and declines to raise a false alarm — the headline differentiator.
- **Ranks by dollars at risk** (`contract value × health gap`) so account managers work the biggest exposure first.
- **Hands the AM a playbook** — a concrete action plus a client-ready talking point for each at-risk account.
- **Time machine** — advance the migration clock day by day and watch accounts shift from healthy to at-risk in real time.

## Architecture

Deliberately layered so the synthetic data source could be swapped for real API clients without touching the detection logic or UI:

```
domain/    Canonical types shared by every layer
sim/       Seeded synthetic data generator (the only thing behind the adapter seam)
adapters/  Normalize each platform's raw shape -> canonical; reconcile pre/post timelines
engine/    Baseline, signal diagnosis, health scoring, AM recommendations (pure, fully tested)
app/       Pipeline orchestration + React state / time machine
ui/        Portfolio board, at-risk queue, account drill-down, playbook panel, demo controls
```

In production, `adapters/beacon` and `adapters/cascade` would wrap the legacy platform's reporting API and Cascade's brand API respectively; nothing in `engine/` or `ui/` would change.

## Getting started

```bash
npm install
npm run dev      # open the printed URL
```

It opens on a sign-in screen (this is an internal tool). Demo credentials are provided separately.

> The login is a **demo-only presentation gate** — it is not real security. A production version would use server-side SSO/OAuth.

Once in, the board opens fully migrated, so the at-risk accounts and total revenue at risk are visible immediately. Click any retailer card (or an at-risk queue row) to open that **retailer's page** (`/retailers/:id`) — its account-manager contact, key metrics, pre/post chart, signals, and the AM playbook. Use **How it works** in the header to see the methodology.

```bash
npm run test     # full test suite across the engine, adapters, and UI
npm run build    # production build
```

## Demo narrative

1. Open on the portfolio board — the headline **total revenue at risk** and the ranked at-risk queue are already populated.
2. Open a **critical** account (e.g., a top publisher that didn't migrate, or a tracking tag that stopped firing) — see the pre/post revenue cliff, the diagnosed root cause, and the dollars at risk.
3. Open the **attribution-window** account: its raw numbers dipped, but the tool keeps it **healthy** and labels the dip a measurement artifact — proving it's intelligent, not a naive threshold.
4. Open **How it works** to show the methodology — the seven signals, the score formula, and how the projections are calculated.
5. Close on the total revenue at risk, and the accounts saved by catching it early.

## Tech

React + TypeScript + Vite · Tailwind CSS · Recharts · Vitest. Fully client-side; deterministic seeded data so every demo run is identical.

---

Design spec and implementation plan live under [`docs/superpowers/`](docs/superpowers/).

# Social Data Health Command Center

An early-warning monitoring tool for the **Rakuten Advertising social data pipeline**.

> **Demo project · synthetic data.** Everything here runs on deterministic, generated data — no real customer or platform data is used or required.

## Why this exists

Rakuten Advertising ingests social data from creator accounts across Instagram, TikTok, Facebook, and YouTube. When the pipeline degrades — connections expire, post ingestion falls silent, API quotas fill up, engagement analytics go missing — the first sign is often a delayed or missing deliverable discovered after the fact.

This tool gives the data-ops team an always-on health view over every creator account and every platform. It diagnoses problems across seven signal categories, surfaces accounts and networks that need attention **before the issue reaches the client**, and ranks them worst-first so the team works the biggest exposure first.

It is a **monitoring tool**: no recommendations playbook, no time machine, no dollar or revenue framing.

## What it does

- **Creator Accounts view** — per-creator health score across all their connected platform accounts, with a severity-ranked needs-attention queue showing creators whose pipeline data is degrading.
- **Platform Health view** — per-network health (Instagram, TikTok, Facebook, YouTube) rolling up all creator connections on that network into a single score and signal breakdown.
- **Seven signal categories** diagnose independent failure modes: Connection Health, Data Freshness, Ingestion Degradation, Engagement Anomalies, API Quota, Platform Issues, and Data Quality.
- **0–100 health score** computed as `100 − Σ(signal.severity × weight)`, clamped to 0–100, with the silent volume-drop detector grading each account against its own trailing baseline.
- **Status tiers**: Healthy (85–100), Watch (65–84), At-risk (40–64), Critical (0–39).

## Architecture

Deliberately layered so the synthetic data source could be swapped for real API clients without touching the detection logic or UI:

```
domain/    Canonical types (SignalKind, CreatorAccount, ChannelHealth, …) shared by every layer
sim/       Seeded synthetic data generator (the only thing behind the adapter seam)
adapters/  Normalize raw platform shape → canonical
engine/    Volume detector, seven signal calculators, health scoring, channel rollup (pure, fully tested)
app/       Pipeline orchestration + React state store
ui/        Creator Accounts view, account drilldown, Platform Health views
```

In production, the adapters would wrap the real platform APIs (Instagram Graph API, TikTok for Business API, etc.); nothing in `engine/` or `ui/` would change.

## Getting started

```bash
npm install
npm run dev      # open the printed URL
```

It opens on a sign-in screen (this is an internal tool). Demo credentials are provided separately.

> The login is a **demo-only presentation gate** — it is not real security. A production version would use server-side SSO/OAuth.

Once in, the Creator Accounts board opens with all 48 synthetic accounts scored and ranked. Unhealthy accounts appear in the needs-attention queue. Click any account card to open that account's drilldown page (`/accounts/:id`) — its platform connections, per-signal breakdown, and health history. Click **Platform Health** in the nav to see the per-network view (`/platforms` and `/platforms/:channel`). Use **How it works** in the header to see the full methodology.

```bash
npm run test     # full test suite across engine, adapters, and UI
npm run build    # production build
```

## Tech

React + TypeScript + Vite · Tailwind CSS · Recharts · Vitest. Fully client-side; deterministic seeded data so every demo run is identical.

---

Design spec and implementation plan live under [`docs/superpowers/`](docs/superpowers/).

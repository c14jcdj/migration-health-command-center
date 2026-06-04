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

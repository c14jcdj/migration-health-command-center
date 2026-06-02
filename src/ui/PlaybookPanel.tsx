import type { Recommendation } from '../domain/types'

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

import { LineChart, Line, XAxis, YAxis, Tooltip, ReferenceLine, ResponsiveContainer, Legend } from 'recharts'
import type { AccountAssessment } from '../domain/types'
import { PlaybookPanel } from './PlaybookPanel'

export function AccountDrilldown({ assessment }: { assessment: AccountAssessment }) {
  const data = assessment.timeline.map((p) => ({
    day: p.day,
    sales: p.sales,
    platform: p.platform,
  }))

  return (
    <div className="space-y-4 p-4">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
        Daily sales (GMV) — before vs. after cutover
      </h2>

      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data}>
            <XAxis dataKey="day" />
            <YAxis />
            <Tooltip />
            <Legend />
            <ReferenceLine x={assessment.advertiser.goLiveDay} stroke="#dc2626" label="cutover" />
            <Line type="monotone" dataKey="sales" stroke="#8529cd" dot={false} name="Daily sales (GMV)" />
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

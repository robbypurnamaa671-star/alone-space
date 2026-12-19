import { HBars, MoodSymbol } from '../../components/bits'
import { ENERGY_LABEL, INFLUENCE_LABEL, MOOD_INFO } from '../../content/labels'
import type { Summary } from '../../utils/insights'

export function MoodBreakdown({ s }: { s: Summary }) {
  if (!s.checkIns) return <p className="text-sm text-muted">No check-ins in this period.</p>
  return (
    <div className="space-y-5">
      <HBars rows={s.moodCounts.map((m) => ({ key: m.mood, count: m.count, tone: MOOD_INFO[m.mood].tone, label: <span className="flex items-center gap-2"><MoodSymbol mood={m.mood} size="sm" />{MOOD_INFO[m.mood].label}</span> }))} />
      <div className="grid grid-cols-2 gap-3 text-sm">
        <div className="rounded-2xl bg-surface-2 p-3">
          <p className="text-xs text-muted">Check-ins</p>
          <p className="mt-0.5 text-lg font-semibold">{s.checkIns}</p>
        </div>
        <div className="rounded-2xl bg-surface-2 p-3">
          <p className="text-xs text-muted">Average energy</p>
          <p className="mt-0.5 text-lg font-semibold">{s.avgEnergy === null ? '—' : `${s.avgEnergy.toFixed(1)} of 5`}</p>
          {s.avgEnergy !== null && <p className="text-xs text-muted">{ENERGY_LABEL[Math.round(s.avgEnergy)]}</p>}
        </div>
      </div>
      {s.influenceCounts.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">Influences you noted</p>
          <HBars rows={s.influenceCounts.slice(0, 5).map((i) => ({ key: i.influence, count: i.count, label: INFLUENCE_LABEL[i.influence] }))} />
        </div>
      )}
    </div>
  )
}

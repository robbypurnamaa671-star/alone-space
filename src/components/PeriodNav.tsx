import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Segmented } from './ui'
import { fmtMonth, fmtShort, todayISO } from '../utils/date'
import { monthRange, shiftRange, weekRange, type Range } from '../utils/insights'

export type PeriodKind = 'week' | 'month'

export function periodLabel(kind: PeriodKind, r: Range) {
  if (kind === 'month') return fmtMonth(r.from)
  const cur = weekRange()
  if (r.from === cur.from) return 'This week'
  return `${fmtShort(r.from)} – ${fmtShort(r.to)}`
}

export function PeriodNav({ kind, range, onChange }: { kind: PeriodKind; range: Range; onChange: (kind: PeriodKind, r: Range) => void }) {
  const isCurrent = range.to >= todayISO()
  return (
    <div className="mb-4">
      <Segmented value={kind} onChange={(k) => onChange(k, k === 'week' ? weekRange() : monthRange())} options={[{ value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }]} />
      <div className="mt-2 flex items-center justify-between">
        <button type="button" aria-label={`Previous ${kind}`} onClick={() => onChange(kind, shiftRange(range, kind, -1))} className="flex h-11 w-11 items-center justify-center rounded-xl text-muted active:bg-surface-2">
          <ChevronLeft size={20} />
        </button>
        <span className="text-sm font-medium" aria-live="polite">{periodLabel(kind, range)}</span>
        <button type="button" aria-label={`Next ${kind}`} disabled={isCurrent} onClick={() => onChange(kind, shiftRange(range, kind, 1))} className="flex h-11 w-11 items-center justify-center rounded-xl text-muted active:bg-surface-2 disabled:opacity-30">
          <ChevronRight size={20} />
        </button>
      </div>
    </div>
  )
}

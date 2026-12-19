import { Feather, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { MoodSymbol } from '../../components/bits'
import { PeriodNav, type PeriodKind } from '../../components/PeriodNav'
import { Button, Card, confirmDialog, Empty, IconButton, Page, Section, Sheet } from '../../components/ui'
import { ENERGY_LABEL, INFLUENCE_LABEL, MOOD_INFO } from '../../content/labels'
import { deleteMood, restoreMood, useData } from '../../services/store'
import { toast } from '../../services/toast'
import type { MoodCheckIn } from '../../types/models'
import { fmtWhen } from '../../utils/date'
import { inRange, summarize, weekRange } from '../../utils/insights'
import { MoodBreakdown } from './MoodSummary'

export function CheckInSheet({ m, onClose }: { m: MoodCheckIn | null; onClose: () => void }) {
  if (!m) return null
  const del = async () => {
    if (!(await confirmDialog({ title: 'Delete this check-in?', confirm: 'Delete', danger: true }))) return
    onClose()
    await deleteMood(m.id)
    toast('Check-in deleted', 'ok', { label: 'Undo', run: () => restoreMood(m) })
  }
  return (
    <Sheet open onClose={onClose} title={fmtWhen(m.createdAt)} footer={<Button variant="danger" icon={<Trash2 size={16} />} onClick={del}>Delete</Button>}>
      <div className="flex items-center gap-3">
        <MoodSymbol mood={m.mood} size="lg" />
        <div>
          <p className="text-lg font-medium">{MOOD_INFO[m.mood].label}</p>
          <p className="text-sm text-muted">{m.energy ? `Energy ${m.energy} of 5 · ${ENERGY_LABEL[m.energy]}` : 'Energy not recorded'}</p>
        </div>
      </div>
      {m.influences.length > 0 && <p className="mt-4 text-sm"><span className="text-muted">Influences: </span>{m.influences.map((i) => INFLUENCE_LABEL[i]).join(', ')}</p>}
      {m.note && <p className="journal-text mt-4 rounded-2xl bg-surface-2 p-4 text-base">{m.note}</p>}
    </Sheet>
  )
}

export default function MoodScreen() {
  const nav = useNavigate()
  const data = useData()
  const [kind, setKind] = useState<PeriodKind>('week')
  const [range, setRange] = useState(weekRange())
  const [open, setOpen] = useState<MoodCheckIn | null>(null)
  const s = summarize(data, range)
  const list = data.moods.filter((m) => inRange(m.createdAt, range)).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  return (
    <Page title="Mood Check-In" back actions={<IconButton label="New check-in" onClick={() => nav('/mood/new')}><Plus size={22} /></IconButton>}>
      <Card onClick={() => nav('/mood/new')} className="hero mb-6 !border-transparent">
        <p className="serif text-2xl">How are you feeling?</p>
        <p className="mt-1 text-sm opacity-80">A quick, private check-in. It takes a few seconds.</p>
      </Card>
      <PeriodNav kind={kind} range={range} onChange={(k, r) => { setKind(k); setRange(r) }} />
      {data.moods.length === 0 ? (
        <Empty icon={<Feather size={28} />} title="No check-ins yet" text="Your summaries will appear here once you check in. There are no right answers." />
      ) : (
        <>
          <Section title="Summary">
            <Card><MoodBreakdown s={s} /></Card>
          </Section>
          <Section title="Check-ins">
            {list.length === 0 ? (
              <p className="text-sm text-muted">No check-ins in this period.</p>
            ) : (
              <ul className="divide-y divide-line overflow-hidden rounded-3xl border border-line/70 bg-surface">
                {list.map((m) => (
                  <li key={m.id}>
                    <button type="button" onClick={() => setOpen(m)} className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left active:bg-surface-2">
                      <MoodSymbol mood={m.mood} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[0.9375rem] font-medium">{MOOD_INFO[m.mood].label}</span>
                        <span className="block truncate text-xs text-muted">{fmtWhen(m.createdAt)}{m.energy ? ` · energy ${m.energy}/5` : ''}{m.note ? ` · ${m.note}` : ''}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </>
      )}
      <p className="mt-4 text-xs leading-relaxed text-muted">These summaries simply count what you recorded. They are not a diagnosis or a measure of mental health. If you are struggling, consider talking to someone you trust or a qualified professional.</p>
      <CheckInSheet m={open} onClose={() => setOpen(null)} />
    </Page>
  )
}

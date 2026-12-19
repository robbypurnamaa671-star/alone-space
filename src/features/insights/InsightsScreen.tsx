import { BookOpen, Car, ChartNoAxesColumn, Feather, Sprout, Timer, Wind } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { Bars } from '../../components/bits'
import { PeriodNav, periodLabel, type PeriodKind } from '../../components/PeriodNav'
import { Card, Chip, Empty, Page, Section, Segmented, Stat } from '../../components/ui'
import { useData } from '../../services/store'
import type { MoodCheckIn, SolitudeSession } from '../../types/models'
import { dayOf, fmtDate, fmtMinutes, fmtTime, fmtWeekday, todayISO } from '../../utils/date'
import { historyItems, insightLines, summarize, weekRange, type HistoryKind, type Range } from '../../utils/insights'
import { CheckInSheet } from '../mood/MoodScreen'
import { MoodBreakdown } from '../mood/MoodSummary'
import { SessionSheet } from '../solitude/SolitudeSetup'

const KIND: Record<HistoryKind, { label: string; icon: typeof Timer }> = {
  solitude: { label: 'Solitude', icon: Timer },
  journal: { label: 'Journal', icon: BookOpen },
  mood: { label: 'Moods', icon: Feather },
  intention: { label: 'Intentions', icon: Sprout },
  breathing: { label: 'Breathing', icon: Wind },
}

// Remember the chosen view while moving between tabs.
let mem: { view: 'summary' | 'history'; kind: PeriodKind; range: Range } = { view: 'summary', kind: 'week', range: weekRange() }

export default function InsightsScreen() {
  const nav = useNavigate()
  const data = useData()
  const [view, setView0] = useState(mem.view)
  const [kind, setKind0] = useState<PeriodKind>(mem.kind)
  const [range, setRange0] = useState<Range>(mem.range)
  const [types, setTypes] = useState<HistoryKind[]>([])
  const [sol, setSol] = useState<SolitudeSession | null>(null)
  const [mood, setMood] = useState<MoodCheckIn | null>(null)
  const setView = (v: typeof view) => { mem = { ...mem, view: v }; setView0(v) }
  const setPeriod = (k: PeriodKind, r: Range) => { mem = { ...mem, kind: k, range: r }; setKind0(k); setRange0(r) }

  const s = useMemo(() => summarize(data, range), [data, range])
  const lines = insightLines(s, range.from === weekRange().from || (kind === 'month' && range.to >= todayISO()) ? kind : 'period')
  const items = useMemo(() => historyItems(data, range).filter((i) => !types.length || types.includes(i.kind)), [data, range, types])
  const empty = !data.solitude.length && !data.journal.length && !data.moods.length && !data.breathing.length && !data.intentions.some((i) => i.completions.length)

  const open = (kind: HistoryKind, id: string) => {
    if (kind === 'journal') nav(`/journal/${id}`)
    else if (kind === 'solitude') setSol(data.solitude.find((x) => x.id === id) ?? null)
    else if (kind === 'mood') setMood(data.moods.find((x) => x.id === id) ?? null)
    else if (kind === 'intention') nav('/intentions')
    else nav('/breathing')
  }

  const days: { day: string; list: typeof items }[] = []
  for (const it of items) {
    const d = dayOf(it.at)
    if (days.length && days[days.length - 1].day === d) days[days.length - 1].list.push(it)
    else days.push({ day: d, list: [it] })
  }

  return (
    <Page title="Insights" subtitle="Calculated only from what you recorded">
      <Segmented className="mb-4" value={view} onChange={setView} options={[{ value: 'summary', label: 'Summary' }, { value: 'history', label: 'History' }]} />
      <PeriodNav kind={kind} range={range} onChange={setPeriod} />
      {empty ? (
        <Empty icon={<ChartNoAxesColumn size={30} />} title="Nothing to reflect on yet" text="As you spend time in your space, simple summaries of your own activity will appear here." />
      ) : view === 'summary' ? (
        <>
          <Card className="mb-6">
            {lines.length ? (
              <ul className="space-y-3">
                {lines.map((l) => <li key={l} className="serif text-lg leading-snug">{l}</li>)}
              </ul>
            ) : (
              <p className="text-muted">No activity recorded for {periodLabel(kind, range).toLowerCase()}.</p>
            )}
          </Card>
          <div className="mb-6 grid grid-cols-2 gap-3">
            <Stat icon={<Timer size={14} />} label="Solitude" value={fmtMinutes(s.solitudeMin)} sub={`${s.solitudeCount} session${s.solitudeCount === 1 ? '' : 's'}${s.topCategory ? ` · mostly ${s.topCategory}` : ''}`} />
            <Stat icon={<Wind size={14} />} label="Breathing" value={fmtMinutes(s.breathingMin)} sub={`${s.breathingCount} session${s.breathingCount === 1 ? '' : 's'}`} />
            <Stat icon={<BookOpen size={14} />} label="Journal entries" value={s.journalCount} />
            <Stat icon={<Feather size={14} />} label="Check-ins" value={s.checkIns} />
            <Stat icon={<Sprout size={14} />} label="Intentions kept" value={s.intentionCompletions} />
            <Stat icon={<Car size={14} />} label="Thoughts resolved" value={s.thoughtsResolved} sub={`${s.thoughtsCaptured} parked`} />
          </div>
          <Section title="Minutes of solitude per day">
            <Card>
              <Bars
                unit="minutes"
                data={s.dailySolitude.map((d) => ({ label: kind === 'week' ? fmtWeekday(d.day) : String(+d.day.slice(8)), title: fmtDate(d.day), value: d.min }))}
                height={kind === 'week' ? 110 : 90}
              />
            </Card>
          </Section>
          <Section title="Moods">
            <Card><MoodBreakdown s={s} /></Card>
          </Section>
          <p className="text-xs leading-relaxed text-muted">Insights count your own entries for the selected period. They do not interpret or diagnose anything.</p>
        </>
      ) : (
        <>
          <div className="no-scrollbar -mx-4 mb-4 flex gap-1.5 overflow-x-auto px-4">
            <Chip active={!types.length} onClick={() => setTypes([])}>All</Chip>
            {(Object.keys(KIND) as HistoryKind[]).map((k) => (
              <Chip key={k} active={types.includes(k)} onClick={() => setTypes(types.includes(k) ? types.filter((x) => x !== k) : [...types, k])}>{KIND[k].label}</Chip>
            ))}
          </div>
          {days.length === 0 ? (
            <p className="text-sm text-muted">Nothing recorded in this period.</p>
          ) : (
            days.map((d) => (
              <section key={d.day} className="mb-5">
                <h2 className="mb-2 px-1 text-xs font-semibold uppercase tracking-wider text-muted">{fmtWeekday(d.day)} · {fmtDate(d.day)}</h2>
                <ul className="divide-y divide-line overflow-hidden rounded-3xl border border-line/70 bg-surface">
                  {d.list.map((it) => {
                    const Icon = KIND[it.kind].icon
                    return (
                      <li key={`${it.kind}-${it.id}`}>
                        <button type="button" onClick={() => open(it.kind, it.kind === 'intention' ? '' : it.id)} className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left active:bg-surface-2">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-accent"><Icon size={17} /></span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[0.9375rem]">{it.title}</span>
                            <span className="block truncate text-xs text-muted">{KIND[it.kind].label} · {it.sub}</span>
                          </span>
                          {it.kind !== 'intention' && <span className="text-xs text-muted">{fmtTime(it.at)}</span>}
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </section>
            ))
          )}
        </>
      )}
      <SessionSheet s={sol} onClose={() => setSol(null)} />
      <CheckInSheet m={mood} onClose={() => setMood(null)} />
    </Page>
  )
}

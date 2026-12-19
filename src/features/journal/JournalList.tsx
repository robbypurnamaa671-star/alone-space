import { BookOpen, Filter, PenLine, Search, Star, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { MoodSymbol, MoodTag } from '../../components/bits'
import { Button, Card, Chip, Empty, IconButton, Input, Label, Page, Segmented, Sheet } from '../../components/ui'
import { MOOD_INFO } from '../../content/labels'
import { useData } from '../../services/store'
import { MOODS, type JournalEntry } from '../../types/models'
import { dayOf, fmtDate, fmtMonth, fmtTime } from '../../utils/date'
import { allTags, emptyFilter, excerpt, filterJournal, type JournalFilter } from '../../utils/journal'
import { cx } from '../../utils/util'

// Filters survive moving between screens during this visit.
let saved: JournalFilter = emptyFilter()

export function EntryCard({ e, onClick }: { e: JournalEntry; onClick: () => void }) {
  return (
    <Card onClick={onClick} className="!p-4">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs text-muted">{fmtDate(dayOf(e.createdAt))} · {fmtTime(e.createdAt)}</p>
          <p className="serif mt-1 truncate text-lg leading-snug">{e.title || <span className="italic text-muted">Untitled</span>}</p>
          {e.body && <p className="mt-1 line-clamp-2 text-sm text-muted">{excerpt(e.body)}</p>}
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
            {e.mood && <MoodTag mood={e.mood} />}
            {e.tags.slice(0, 3).map((t) => (
              <span key={t} className="text-xs text-muted">#{t}</span>
            ))}
          </div>
        </div>
        {e.favorite && <Star size={18} className="mt-1 shrink-0 fill-current text-lav" aria-label="Favorite" />}
      </div>
    </Card>
  )
}

export default function JournalList() {
  const nav = useNavigate()
  const data = useData()
  const [f, setF0] = useState<JournalFilter>(saved)
  const [open, setOpen] = useState(false)
  const setF = (n: JournalFilter) => {
    saved = n
    setF0(n)
  }
  const list = useMemo(() => filterJournal(data.journal, f), [data.journal, f])
  const tags = useMemo(() => allTags(data.journal), [data.journal])
  const draft = data.drafts.find((d) => d.id === 'new' && (d.title.trim() || d.body.trim()))
  const active = f.moods.length + (f.from ? 1 : 0) + (f.to ? 1 : 0) + (f.favorites ? 1 : 0) + (f.tag ? 1 : 0)

  const groups: { month: string; items: JournalEntry[] }[] = []
  for (const e of list) {
    const m = dayOf(e.createdAt).slice(0, 7)
    const g = groups[groups.length - 1]
    if (g && g.month === m) g.items.push(e)
    else groups.push({ month: m, items: [e] })
  }

  return (
    <Page
      title="Journal"
      subtitle="Private, only on this device"
      actions={<IconButton label="New entry" onClick={() => nav('/journal/new')}><PenLine size={22} /></IconButton>}
    >
      {draft && (
        <Card onClick={() => nav('/journal/new')} className="mb-4 border-dashed !bg-lav-soft/50">
          <p className="text-xs font-medium uppercase tracking-wider text-muted">Unsaved draft</p>
          <p className="serif mt-1 truncate text-lg">{draft.title || excerpt(draft.body, 60) || 'Untitled'}</p>
          <p className="text-sm text-accent">Continue writing</p>
        </Card>
      )}
      {data.journal.length > 0 && (
        <div className="mb-3 flex gap-2">
          <div className="flex min-h-12 min-w-0 flex-1 items-center gap-2 rounded-2xl border border-line bg-surface px-3 focus-within:border-accent">
            <Search size={18} className="shrink-0 text-muted" aria-hidden />
            <input value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} placeholder="Search your entries" aria-label="Search journal" className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted/70" enterKeyHint="search" />
            {f.q && <button type="button" aria-label="Clear search" onClick={() => setF({ ...f, q: '' })} className="flex h-9 w-9 items-center justify-center text-muted"><X size={16} /></button>}
          </div>
          <IconButton label={`Filters${active ? ` (${active} on)` : ''}`} onClick={() => setOpen(true)} className={cx('border border-line', active > 0 && '!bg-lav-soft')}>
            <Filter size={20} />
          </IconButton>
        </div>
      )}
      {active > 0 && (
        <div className="no-scrollbar -mx-4 mb-3 flex gap-2 overflow-x-auto px-4">
          {f.favorites && <Chip active onClick={() => setF({ ...f, favorites: false })}>Favorites <X size={14} /></Chip>}
          {f.moods.map((m) => <Chip key={m} active onClick={() => setF({ ...f, moods: f.moods.filter((x) => x !== m) })}>{MOOD_INFO[m].label} <X size={14} /></Chip>)}
          {f.tag && <Chip active onClick={() => setF({ ...f, tag: '' })}>#{f.tag} <X size={14} /></Chip>}
          {(f.from || f.to) && <Chip active onClick={() => setF({ ...f, from: '', to: '' })}>{f.from ? fmtDate(f.from) : '…'} – {f.to ? fmtDate(f.to) : '…'} <X size={14} /></Chip>}
          <Chip onClick={() => setF({ ...emptyFilter(), q: f.q, order: f.order })}>Clear all</Chip>
        </div>
      )}

      {data.journal.length === 0 ? (
        <Empty icon={<BookOpen size={30} />} title="No journal entries yet." text="This is a good place to begin. Write a line, a page, or just a single word." action={<Button variant="primary" icon={<PenLine size={18} />} onClick={() => nav('/journal/new')}>Write your first entry</Button>} />
      ) : list.length === 0 ? (
        <Empty icon={<Search size={28} />} title="Nothing matches" text="Try other words or clear the filters." action={<Button onClick={() => setF(emptyFilter())}>Clear search and filters</Button>} />
      ) : (
        <>
          <p className="mb-2 text-xs text-muted" role="status">{list.length} {list.length === 1 ? 'entry' : 'entries'}{f.order === 'oldest' ? ', oldest first' : ''}</p>
          {groups.map((g) => (
            <section key={g.month} className="mb-5">
              <h2 className="mb-2 px-1 text-xs font-semibold uppercase tracking-wider text-muted">{fmtMonth(g.month + '-01')}</h2>
              <div className="space-y-2.5">
                {g.items.map((e) => <EntryCard key={e.id} e={e} onClick={() => nav(`/journal/${e.id}`)} />)}
              </div>
            </section>
          ))}
        </>
      )}

      <Sheet open={open} onClose={() => setOpen(false)} title="Filter entries" footer={<><Button className="flex-1" onClick={() => setF({ ...emptyFilter(), q: f.q })}>Reset</Button><Button variant="primary" className="flex-1" onClick={() => setOpen(false)}>Show {list.length}</Button></>}>
        <Label label="Order" group>
          <Segmented value={f.order} onChange={(order) => setF({ ...f, order })} options={[{ value: 'newest', label: 'Newest first' }, { value: 'oldest', label: 'Oldest first' }]} />
        </Label>
        <Label label="Mood" group>
          <div className="flex flex-wrap gap-2">
            {MOODS.map((m) => (
              <Chip key={m} active={f.moods.includes(m)} onClick={() => setF({ ...f, moods: f.moods.includes(m) ? f.moods.filter((x) => x !== m) : [...f.moods, m] })}>
                <MoodSymbol mood={m} size="sm" /> {MOOD_INFO[m].label}
              </Chip>
            ))}
          </div>
        </Label>
        <div className="grid grid-cols-2 gap-3">
          <Label label="From"><Input type="date" value={f.from} max={f.to || undefined} onChange={(e) => setF({ ...f, from: e.target.value })} /></Label>
          <Label label="To"><Input type="date" value={f.to} min={f.from || undefined} onChange={(e) => setF({ ...f, to: e.target.value })} /></Label>
        </div>
        <Label label="Show" group>
          <Chip active={f.favorites} onClick={() => setF({ ...f, favorites: !f.favorites })}><Star size={14} /> Favorites only</Chip>
        </Label>
        {tags.length > 0 && (
          <Label label="Tag" group>
            <div className="flex flex-wrap gap-2">
              {tags.slice(0, 20).map((t) => <Chip key={t} active={f.tag === t} onClick={() => setF({ ...f, tag: f.tag === t ? '' : t })}>#{t}</Chip>)}
            </div>
          </Label>
        )}
      </Sheet>
    </Page>
  )
}

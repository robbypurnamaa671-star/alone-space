import { Archive, ArchiveRestore, Check, MoreHorizontal, Pencil, Plus, Sprout, Star, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { ActionSheet, Button, Card, Chip, confirmDialog, Empty, IconButton, Input, Label, Page, Section, Segmented, Sheet, TextArea } from '../../components/ui'
import { INTENTION_EXAMPLES } from '../../content/prompts'
import { deleteIntention, focusIntention, restoreIntention, saveIntention, setFocus, setIntentionArchived, toggleIntentionDone, useData, usePrefs } from '../../services/store'
import { toast } from '../../services/toast'
import type { PersonalIntention } from '../../types/models'
import { fmtDate, fmtWeekday, todayISO } from '../../utils/date'
import { recentCompletions } from '../../utils/insights'
import { cx } from '../../utils/util'

type Draft = { id?: string; title: string; note: string; repeat: 'daily' | 'once' }

function IntentionCard({ i, focused, onMore }: { i: PersonalIntention; focused: boolean; onMore: () => void }) {
  const today = todayISO()
  const done = i.repeat === 'daily' ? i.completions.includes(today) : i.completions.length > 0
  const week = recentCompletions(i.completions, 7, today)
  const kept = week.filter((d) => d.done).length
  return (
    <Card className={cx(focused && '!border-lav')}>
      <div className="flex items-start gap-3">
        {!i.archived && (
          <button
            type="button"
            role="checkbox"
            aria-checked={done}
            aria-label={i.repeat === 'daily' ? `Done today: ${i.title}` : `Done: ${i.title}`}
            onClick={() => toggleIntentionDone(i.id, i.repeat === 'once' && done ? i.completions[0] : today)}
            className={cx('flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 transition', done ? 'border-sage bg-sage text-white' : 'border-line text-transparent')}
          >
            <Check size={20} />
          </button>
        )}
        <div className="min-w-0 flex-1 pt-1">
          <p className={cx('text-[0.9375rem] font-medium leading-snug', done && i.repeat === 'once' && 'text-muted line-through')}>{i.title}</p>
          {i.note && <p className="mt-0.5 text-sm text-muted">{i.note}</p>}
          <p className="mt-1 text-xs text-muted">
            {focused && <span className="text-lav">Today's focus · </span>}
            {i.repeat === 'daily' ? `Daily · kept on ${kept} of the last 7 days` : done ? `Done on ${fmtDate(i.completions[0])}` : 'One-time'}
          </p>
          {i.repeat === 'daily' && (
            <div className="mt-2 flex gap-1.5" aria-hidden>
              {week.map((d) => (
                <span key={d.day} className="flex flex-col items-center gap-0.5">
                  <span className={cx('h-2.5 w-2.5 rounded-full', d.done ? 'bg-sage' : 'bg-line')} />
                  <span className="text-[0.55rem] text-muted">{fmtWeekday(d.day).slice(0, 1)}</span>
                </span>
              ))}
            </div>
          )}
        </div>
        <IconButton label={`Options for ${i.title}`} onClick={onMore}><MoreHorizontal size={20} /></IconButton>
      </div>
    </Card>
  )
}

export default function IntentionsScreen() {
  const data = useData()
  const prefs = usePrefs()
  const [draft, setDraft] = useState<Draft | null>(null)
  const [more, setMore] = useState<PersonalIntention | null>(null)
  const [showArchived, setShowArchived] = useState(false)
  const focus = focusIntention(data, prefs)
  const active = data.intentions.filter((i) => !i.archived).sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  const archived = data.intentions.filter((i) => i.archived)

  const save = async () => {
    if (!draft?.title.trim()) return
    await saveIntention(draft)
    toast(draft.id ? 'Intention updated' : 'Intention added')
    setDraft(null)
  }
  const del = async (i: PersonalIntention) => {
    if (!(await confirmDialog({ title: 'Delete this intention?', text: 'Its progress will be removed too. Archiving keeps it instead.', confirm: 'Delete', danger: true }))) return
    await deleteIntention(i.id)
    toast('Intention deleted', 'ok', { label: 'Undo', run: () => restoreIntention(i) })
  }

  return (
    <Page title="Personal Intentions" back actions={<IconButton label="New intention" onClick={() => setDraft({ title: '', note: '', repeat: 'daily' })}><Plus size={22} /></IconButton>}>
      <p className="serif mb-5 text-lg text-muted">Gentle aims, not obligations. Missing a day is simply part of life.</p>
      {active.length === 0 ? (
        <Empty icon={<Sprout size={28} />} title="No intentions yet" text="Choose something small that helps protect your peace." action={<Button variant="primary" icon={<Plus size={18} />} onClick={() => setDraft({ title: '', note: '', repeat: 'daily' })}>Add an intention</Button>} />
      ) : (
        <div className="space-y-2.5">
          {active.map((i) => <IntentionCard key={i.id} i={i} focused={focus?.id === i.id} onMore={() => setMore(i)} />)}
        </div>
      )}
      {archived.length > 0 && (
        <Section className="mt-8" title={`Archived (${archived.length})`} action={<button type="button" className="min-h-10 px-2 text-sm text-accent" onClick={() => setShowArchived(!showArchived)} aria-expanded={showArchived}>{showArchived ? 'Hide' : 'Show'}</button>}>
          {showArchived && <div className="space-y-2.5">{archived.map((i) => <IntentionCard key={i.id} i={i} focused={false} onMore={() => setMore(i)} />)}</div>}
        </Section>
      )}

      <ActionSheet
        open={!!more}
        onClose={() => setMore(null)}
        title={more?.title}
        actions={more ? [
          ...(!more.archived ? [{ label: focus?.id === more.id ? 'Remove as today’s focus' : 'Make today’s focus', icon: <Star size={18} />, onClick: () => setFocus(focus?.id === more.id ? null : more.id) }] : []),
          { label: 'Edit', icon: <Pencil size={18} />, onClick: () => setDraft({ id: more.id, title: more.title, note: more.note, repeat: more.repeat }) },
          more.archived
            ? { label: 'Unarchive', icon: <ArchiveRestore size={18} />, onClick: () => setIntentionArchived(more.id, false) }
            : { label: 'Archive', icon: <Archive size={18} />, onClick: () => setIntentionArchived(more.id, true) },
          { label: 'Delete', icon: <Trash2 size={18} />, danger: true, onClick: () => del(more) },
        ] : []}
      />

      <Sheet open={!!draft} onClose={() => setDraft(null)} title={draft?.id ? 'Edit intention' : 'New intention'} footer={<Button variant="primary" className="flex-1" disabled={!draft?.title.trim()} onClick={save}>Save</Button>}>
        {draft && (
          <>
            <Label label="Intention">
              <Input value={draft.title} maxLength={120} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="Something gentle you want to do" />
            </Label>
            {!draft.id && (
              <div className="-mt-2 mb-4 flex flex-wrap gap-1.5">
                {INTENTION_EXAMPLES.map((x) => <Chip key={x} onClick={() => setDraft({ ...draft, title: x })} active={draft.title === x}>{x}</Chip>)}
              </div>
            )}
            <Label label="Repeat" group>
              <Segmented value={draft.repeat} onChange={(repeat) => setDraft({ ...draft, repeat })} options={[{ value: 'daily', label: 'Every day' }, { value: 'once', label: 'Just once' }]} />
            </Label>
            <Label label="Note (optional)">
              <TextArea rows={2} maxLength={500} value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} placeholder="Why it matters to you" />
            </Label>
          </>
        )}
      </Sheet>
    </Page>
  )
}

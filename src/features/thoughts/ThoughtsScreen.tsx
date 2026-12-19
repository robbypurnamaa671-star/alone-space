import { Archive, ArchiveRestore, BookOpen, Car, Check, Pencil, RotateCcw, Send, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { ActionSheet, Button, Chip, confirmDialog, Empty, Page, Segmented, Sheet, TextArea } from '../../components/ui'
import { THOUGHT_INFO } from '../../content/labels'
import { addThought, deleteThought, moveThoughtToJournal, restoreThought, updateThought, useData } from '../../services/store'
import { toast } from '../../services/toast'
import { THOUGHT_CATEGORIES, type ThoughtCategory, type ThoughtItem } from '../../types/models'
import { fmtWhen } from '../../utils/date'
import { cx } from '../../utils/util'

type Tab = 'open' | 'resolved' | 'archived'

export default function ThoughtsScreen() {
  const nav = useNavigate()
  const data = useData()
  const [text, setText] = useState('')
  const [cat, setCat] = useState<ThoughtCategory>('worries')
  const [tab, setTab] = useState<Tab>('open')
  const [filter, setFilter] = useState<ThoughtCategory | ''>('')
  const [act, setAct] = useState<ThoughtItem | null>(null)
  const [edit, setEdit] = useState<ThoughtItem | null>(null)
  const [editText, setEditText] = useState('')
  const [editCat, setEditCat] = useState<ThoughtCategory>('worries')

  const list = data.thoughts.filter((t) => t.status === tab && (!filter || t.category === filter)).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const counts = { open: 0, resolved: 0, archived: 0 }
  for (const t of data.thoughts) counts[t.status]++

  const capture = async () => {
    if (!text.trim()) return
    await addThought(text, cat)
    setText('')
    setTab('open')
    toast('Parked. You can come back to it later.')
  }
  const move = async (t: ThoughtItem) => {
    const id = await moveThoughtToJournal(t.id)
    if (id) nav(`/journal/${id}/edit`)
  }
  const del = async (t: ThoughtItem) => {
    if (!(await confirmDialog({ title: 'Delete this thought?', confirm: 'Delete', danger: true }))) return
    await deleteThought(t.id)
    toast('Thought deleted', 'ok', { label: 'Undo', run: () => restoreThought(t) })
  }

  return (
    <Page title="Thought Parking Lot" back>
      <p className="serif mb-4 text-lg text-muted">Park a thought here so you do not have to hold it right now.</p>
      <div className="card-shadow rounded-3xl border border-line/70 bg-surface p-3">
        <TextArea rows={2} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} placeholder="What is on your mind?" aria-label="New thought" className="!border-0 !bg-transparent !px-1" />
        <div className="no-scrollbar -mx-3 mt-1 flex gap-1.5 overflow-x-auto px-3" role="radiogroup" aria-label="Category">
          {THOUGHT_CATEGORIES.map((c) => <Chip key={c} active={cat === c} onClick={() => setCat(c)}>{THOUGHT_INFO[c]}</Chip>)}
        </div>
        <div className="mt-2 flex justify-end">
          <Button variant="primary" size="sm" icon={<Send size={15} />} onClick={capture} disabled={!text.trim()}>Park it</Button>
        </div>
      </div>

      <Segmented className="mt-6" value={tab} onChange={setTab} options={[{ value: 'open', label: `Parked ${counts.open || ''}` }, { value: 'resolved', label: `Resolved ${counts.resolved || ''}` }, { value: 'archived', label: 'Archived' }]} />
      <div className="no-scrollbar -mx-4 mt-3 flex gap-1.5 overflow-x-auto px-4">
        <Chip active={!filter} onClick={() => setFilter('')}>All</Chip>
        {THOUGHT_CATEGORIES.map((c) => <Chip key={c} active={filter === c} onClick={() => setFilter(filter === c ? '' : c)}>{THOUGHT_INFO[c]}</Chip>)}
      </div>

      <div className="mt-4 space-y-2.5">
        {list.length === 0 ? (
          <Empty icon={<Car size={28} />} title={tab === 'open' ? 'Nothing parked right now' : tab === 'resolved' ? 'No resolved thoughts' : 'Nothing archived'} text={tab === 'open' ? 'When a thought keeps circling, write it down here and let it rest.' : undefined} />
        ) : (
          list.map((t) => (
            <button key={t.id} type="button" onClick={() => setAct(t)} className="card-shadow flex w-full items-start gap-3 rounded-3xl border border-line/70 bg-surface p-4 text-left active:bg-surface-2">
              <span className={cx('mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border', t.status === 'resolved' ? 'border-sage bg-sage text-white' : 'border-line')} aria-hidden>
                {t.status === 'resolved' && <Check size={12} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className={cx('block whitespace-pre-wrap break-words text-[0.9375rem]', t.status !== 'open' && 'text-muted')}>{t.text}</span>
                <span className="mt-1 block text-xs text-muted">{THOUGHT_INFO[t.category]} · {fmtWhen(t.createdAt)}{t.journalId ? ' · moved to journal' : ''}</span>
              </span>
            </button>
          ))
        )}
      </div>

      <ActionSheet
        open={!!act}
        onClose={() => setAct(null)}
        title="This thought"
        actions={act ? [
          act.status === 'open'
            ? { label: 'Mark as resolved', icon: <Check size={18} />, onClick: () => updateThought(act.id, { status: 'resolved' }) }
            : { label: 'Move back to parked', icon: <RotateCcw size={18} />, onClick: () => updateThought(act.id, { status: 'open' }) },
          { label: act.journalId ? 'Open in journal' : 'Move into journal', icon: <BookOpen size={18} />, onClick: () => (act.journalId && data.journal.some((j) => j.id === act.journalId) ? nav(`/journal/${act.journalId}`) : move(act)) },
          { label: 'Edit', icon: <Pencil size={18} />, onClick: () => { setEdit(act); setEditText(act.text); setEditCat(act.category) } },
          act.status === 'archived'
            ? { label: 'Unarchive', icon: <ArchiveRestore size={18} />, onClick: () => updateThought(act.id, { status: 'open' }) }
            : { label: 'Archive', icon: <Archive size={18} />, onClick: () => updateThought(act.id, { status: 'archived' }) },
          { label: 'Delete', icon: <Trash2 size={18} />, danger: true, onClick: () => del(act) },
        ] : []}
      />
      <Sheet open={!!edit} onClose={() => setEdit(null)} title="Edit thought" footer={<Button variant="primary" className="flex-1" disabled={!editText.trim()} onClick={async () => { await updateThought(edit!.id, { text: editText, category: editCat }); setEdit(null) }}>Save</Button>}>
        <TextArea rows={4} maxLength={1000} value={editText} onChange={(e) => setEditText(e.target.value)} aria-label="Thought" />
        <div className="mt-3 flex flex-wrap gap-1.5">
          {THOUGHT_CATEGORIES.map((c) => <Chip key={c} active={editCat === c} onClick={() => setEditCat(c)}>{THOUGHT_INFO[c]}</Chip>)}
        </div>
      </Sheet>
    </Page>
  )
}

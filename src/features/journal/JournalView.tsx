import { Pencil, Star, Trash2 } from 'lucide-react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { MoodTag } from '../../components/bits'
import { confirmDialog, IconButton, Page } from '../../components/ui'
import { deleteJournal, restoreJournal, toggleFavorite, useData } from '../../services/store'
import { toast } from '../../services/toast'
import { dayOf, fmtLong, fmtTime } from '../../utils/date'
import { wordCount } from '../../utils/journal'

export default function JournalView() {
  const { id } = useParams()
  const nav = useNavigate()
  const e = useData().journal.find((j) => j.id === id)
  if (!e) return <Navigate to="/journal" replace />
  const del = async () => {
    if (!(await confirmDialog({ title: 'Delete this entry?', text: 'It will be permanently removed from this device.', confirm: 'Delete', danger: true }))) return
    await deleteJournal(e.id)
    nav('/journal', { replace: true })
    toast('Entry deleted', 'ok', { label: 'Undo', run: () => restoreJournal(e) })
  }
  return (
    <Page
      title=""
      back="/journal"
      actions={
        <>
          <IconButton label={e.favorite ? 'Remove from favorites' : 'Add to favorites'} aria-pressed={e.favorite} onClick={() => toggleFavorite(e.id)}>
            <Star size={21} className={e.favorite ? 'fill-current text-lav' : ''} />
          </IconButton>
          <IconButton label="Edit" onClick={() => nav(`/journal/${e.id}/edit`)}><Pencil size={20} /></IconButton>
          <IconButton label="Delete" onClick={del}><Trash2 size={20} /></IconButton>
        </>
      }
    >
      <article className="mx-auto max-w-2xl px-1">
        <p className="text-sm text-muted">{fmtLong(new Date(e.createdAt))} · {fmtTime(e.createdAt)}</p>
        {e.updatedAt.slice(0, 16) !== e.createdAt.slice(0, 16) && dayOf(e.updatedAt) !== dayOf(e.createdAt) && <p className="text-xs text-muted">Edited {fmtLong(new Date(e.updatedAt))}</p>}
        {e.mood && <div className="mt-3"><MoodTag mood={e.mood} /></div>}
        {e.prompt && <p className="serif mt-5 text-lg italic text-muted">{e.prompt}</p>}
        {e.title && <h1 className="serif mt-3 text-[1.9rem] leading-tight">{e.title}</h1>}
        <div className="journal-text mt-4 select-text">{e.body}</div>
        {e.tags.length > 0 && (
          <div className="mt-6 flex flex-wrap gap-2">
            {e.tags.map((t) => <span key={t} className="rounded-full bg-lav-soft px-3 py-1 text-sm">#{t}</span>)}
          </div>
        )}
        <p className="mt-8 text-xs text-muted">{wordCount(e.body)} words</p>
      </article>
    </Page>
  )
}

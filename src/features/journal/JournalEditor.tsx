import { Check, ChevronLeft, Lightbulb, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { MoodPicker, TagInput } from '../../components/bits'
import { Button, IconButton, Notice } from '../../components/ui'
import { JOURNAL_PROMPTS } from '../../content/prompts'
import { discardDraft, getData, getDraft, saveDraft, saveJournal, useData, validateJournal } from '../../services/store'
import { toast } from '../../services/toast'
import type { Mood } from '../../types/models'
import { allTags, wordCount } from '../../utils/journal'
import { cx } from '../../utils/util'

export default function JournalEditor() {
  const { id } = useParams()
  const nav = useNavigate()
  const data = useData()
  const entry = id ? getData().journal.find((j) => j.id === id) : undefined
  const key = id ?? 'new'
  const initial = useMemo(() => {
    const d = getDraft(key)
    const base = { title: entry?.title ?? '', body: entry?.body ?? '', mood: entry?.mood ?? null, tags: entry?.tags ?? [], prompt: entry?.prompt ?? '' }
    const restored = !!d && (d.title !== base.title || d.body !== base.body) && (!!d.title.trim() || !!d.body.trim())
    return { ...(restored ? { title: d!.title, body: d!.body, mood: d!.mood, tags: d!.tags, prompt: d!.prompt } : base), restored, base }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const [title, setTitle] = useState(initial.title)
  const [body, setBody] = useState(initial.body)
  const [mood, setMood] = useState<Mood | null>(initial.mood)
  const [tags, setTags] = useState<string[]>(initial.tags)
  const [prompt, setPrompt] = useState(initial.prompt)
  const [restored, setRestored] = useState(initial.restored)
  const [showPrompts, setShowPrompts] = useState(false)
  const [details, setDetails] = useState(!!(initial.mood || initial.tags.length))
  const [err, setErr] = useState('')
  const saving = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const suggestions = useMemo(() => allTags(data.journal), [data.journal])

  const dirty = title !== initial.base.title || body !== initial.base.body || mood !== initial.base.mood || tags.join() !== initial.base.tags.join() || prompt !== initial.base.prompt
  const snapshot = useRef({ title, body, mood, tags, prompt, dirty })
  snapshot.current = { title, body, mood, tags, prompt, dirty }

  const flush = useCallback(() => {
    clearTimeout(timer.current)
    const s = snapshot.current
    if (saving.current) return
    if (s.dirty && (s.title.trim() || s.body.trim())) saveDraft({ id: key, title: s.title, body: s.body, mood: s.mood, tags: s.tags, prompt: s.prompt })
    else if (getDraft(key)) discardDraft(key)
  }, [key])

  // Autosave a draft shortly after each change, when the app is backgrounded, and on leaving.
  useEffect(() => {
    clearTimeout(timer.current)
    timer.current = setTimeout(flush, 700)
  }, [title, body, mood, tags, prompt, flush])
  useEffect(() => {
    window.addEventListener('app-pause', flush)
    return () => {
      window.removeEventListener('app-pause', flush)
      flush()
    }
  }, [flush])

  if (id && !entry) return <Navigate to="/journal" replace />

  const leave = () => {
    flush()
    if (snapshot.current.dirty && (title.trim() || body.trim())) toast('Draft kept. It will be here when you come back.')
    nav(-1)
  }
  const save = async () => {
    const e = validateJournal({ title, body })
    if (e) return setErr(e)
    saving.current = true
    clearTimeout(timer.current)
    const rec = await saveJournal({ id, title, body, mood, tags, prompt })
    if (!rec) {
      saving.current = false
      return setErr('Could not save. Your draft is kept.')
    }
    toast(id ? 'Entry updated' : 'Entry saved')
    if (id) nav(-1)
    else nav(`/journal/${rec.id}`, { replace: true })
  }
  const discardRestored = async () => {
    await discardDraft(key)
    setTitle(initial.base.title)
    setBody(initial.base.body)
    setMood(initial.base.mood)
    setTags(initial.base.tags)
    setPrompt(initial.base.prompt)
    setRestored(false)
  }

  return (
    <div className="pt-safe flex min-h-full flex-col">
      <header className="sticky top-0 z-20 flex min-h-14 items-center gap-1 bg-bg/95 px-2 backdrop-blur">
        <IconButton label="Back. Your draft is kept." onClick={leave}><ChevronLeft size={24} /></IconButton>
        <span className="flex-1 text-sm text-muted">{id ? 'Edit entry' : 'New entry'}</span>
        <span className="mr-2 text-xs text-muted" aria-live="polite">{wordCount(body)} words</span>
        <Button variant="primary" size="sm" icon={<Check size={16} />} onClick={save}>Save</Button>
      </header>
      <main className="anim-page mx-auto w-full max-w-2xl flex-1 px-5 pb-16">
        {restored && (
          <Notice tone="tip" className="mb-4">
            We restored your unsaved draft.{' '}
            <button type="button" className="font-medium underline" onClick={discardRestored}>Discard it</button>
          </Notice>
        )}
        {prompt ? (
          <div className="mb-3 flex items-start gap-2 rounded-2xl bg-lav-soft/70 px-4 py-3">
            <p className="serif flex-1 text-lg italic">{prompt}</p>
            <button type="button" aria-label="Remove prompt" onClick={() => setPrompt('')} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted"><X size={16} /></button>
          </div>
        ) : (
          <button type="button" onClick={() => setShowPrompts(!showPrompts)} aria-expanded={showPrompts} className="mb-2 flex min-h-11 items-center gap-2 text-sm text-muted">
            <Lightbulb size={16} /> {showPrompts ? 'Hide prompts' : 'Need a prompt? Optional'}
          </button>
        )}
        {showPrompts && !prompt && (
          <div className="anim-pop mb-4 flex flex-col gap-1.5">
            {JOURNAL_PROMPTS.map((p) => (
              <button key={p} type="button" onClick={() => { setPrompt(p); setShowPrompts(false) }} className="min-h-11 rounded-xl border border-line bg-surface px-3 py-2 text-left text-sm">
                {p}
              </button>
            ))}
            <button type="button" onClick={() => setShowPrompts(false)} className="min-h-11 text-left text-sm text-muted">Skip and write freely</button>
          </div>
        )}
        <input
          value={title}
          onChange={(e) => { setTitle(e.target.value); setErr('') }}
          maxLength={120}
          placeholder="Title (optional)"
          aria-label="Title"
          className="serif w-full bg-transparent py-2 text-[1.6rem] leading-tight outline-none placeholder:text-muted/60"
        />
        <textarea
          value={body}
          onChange={(e) => { setBody(e.target.value); setErr('') }}
          placeholder="Write freely. No one else will read this."
          aria-label="Your thoughts"
          autoFocus={!id && !initial.restored}
          className="journal-text mt-1 min-h-[45dvh] w-full bg-transparent outline-none placeholder:text-muted/60 [field-sizing:content]"
        />
        {err && <p role="alert" className="mb-2 text-sm text-danger">{err}</p>}
        <div className="mt-4 border-t border-line pt-4">
          <button type="button" onClick={() => setDetails(!details)} aria-expanded={details} className={cx('min-h-11 text-sm font-medium', details ? 'text-ink' : 'text-accent')}>
            {details ? 'Mood and tags' : '+ Add mood or tags'}
          </button>
          {details && (
            <div className="anim-pop mt-2 space-y-4">
              <div>
                <p className="mb-2 text-sm text-muted">Mood (optional)</p>
                <MoodPicker value={mood} onChange={setMood} allowNone compact />
              </div>
              <div>
                <p className="mb-2 text-sm text-muted">Tags (optional)</p>
                <TagInput tags={tags} onChange={setTags} suggestions={suggestions} />
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}

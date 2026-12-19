// App state: loaded from IndexedDB once at start-up, kept in memory, and written
// through on every change. Preferences live in localStorage.
// Journal text is never written to the console.
import { useSyncExternalStore } from 'react'
import { batch, emptyData, loadAll, replaceAll, type Op } from '../storage/db'
import { cleanPrefs, cleanSoundPrefs, DEFAULT_PREFS, DEFAULT_SOUND_PREFS, PREFS_KEY, readJSON, SOUND_PREFS_KEY, writeJSON } from '../storage/prefs'
import { cleanTags, LIMITS, sanitizeData } from '../storage/validate'
import type {
  AppData, BreathingSession, JournalDraft, JournalEntry, Mood, MoodCheckIn, PersonalIntention, SolitudeSession,
  SoundPreferences, ThoughtCategory, ThoughtItem, UserPreferences,
} from '../types/models'
import { todayISO } from '../utils/date'
import { nowISO, uid } from '../utils/util'
import { toast } from './toast'

let data: AppData = emptyData()
let prefs: UserPreferences = DEFAULT_PREFS
let soundPrefs: SoundPreferences = DEFAULT_SOUND_PREFS
let storageError = false
export let startupDropped = 0

const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export async function initStore() {
  prefs = cleanPrefs(readJSON(PREFS_KEY))
  soundPrefs = cleanSoundPrefs(readJSON(SOUND_PREFS_KEY))
  const res = sanitizeData(await loadAll())
  data = res.data
  startupDropped = res.dropped
  navigator.storage?.persist?.().catch(() => {})
}

export const getData = () => data
export const getPrefs = () => prefs
export const getSoundPrefs = () => soundPrefs
export const useData = () => useSyncExternalStore(subscribe, () => data)
export const usePrefs = () => useSyncExternalStore(subscribe, () => prefs)
export const useSoundPrefs = () => useSyncExternalStore(subscribe, () => soundPrefs)
export const useStorageError = () => useSyncExternalStore(subscribe, () => storageError)

export function setPrefs(patch: Partial<UserPreferences>) {
  prefs = cleanPrefs({ ...prefs, ...patch })
  if (!writeJSON(PREFS_KEY, prefs)) toast('Could not save your settings to device storage.', 'error')
  emit()
}

export function setSoundPrefs(patch: Partial<SoundPreferences>) {
  soundPrefs = cleanSoundPrefs({ ...soundPrefs, ...patch })
  writeJSON(SOUND_PREFS_KEY, soundPrefs)
  emit()
}

/** Apply ops to memory immediately, then persist them as one transaction. */
function commit(ops: Op[]): Promise<boolean> {
  const next = { ...data }
  for (const o of ops) {
    const list = next[o.c] as { id: string }[]
    const del = new Set(o.del ?? [])
    const put = new Map(((o.put ?? []) as { id: string }[]).map((r) => [r.id, r]))
    const updated = list.filter((r) => !del.has(r.id)).map((r) => put.get(r.id) ?? r)
    for (const [id, r] of put) if (!list.some((x) => x.id === id)) updated.push(r)
    ;(next as Record<string, unknown>)[o.c] = updated
  }
  data = next
  emit()
  return batch(ops).then(
    () => {
      if (storageError) {
        storageError = false
        emit()
      }
      return true
    },
    () => {
      storageError = true
      emit()
      toast('Could not save to device storage. Free up space, then export a backup in Settings.', 'error')
      return false
    },
  )
}

const stamp = <T extends object>(r: T & { id?: string; createdAt?: string }) => {
  const now = nowISO()
  return { ...r, id: r.id || uid(), createdAt: r.createdAt || now, updatedAt: now }
}

// ---------- journal ----------

export type JournalInput = Pick<JournalEntry, 'title' | 'body' | 'mood' | 'tags' | 'prompt'> & { id?: string; favorite?: boolean; createdAt?: string }

export function validateJournal(e: Pick<JournalEntry, 'title' | 'body'>): string | null {
  if (!e.title.trim() && !e.body.trim()) return 'Write something or add a title before saving.'
  if (e.title.length > LIMITS.title) return `Keep the title under ${LIMITS.title} characters.`
  if (e.body.length > LIMITS.body) return 'This entry is too long to save.'
  return null
}

export async function saveJournal(input: JournalInput): Promise<JournalEntry | null> {
  if (validateJournal(input)) return null
  const prev = input.id ? data.journal.find((j) => j.id === input.id) : undefined
  const rec = stamp({
    ...prev,
    ...input,
    title: input.title.trim().slice(0, LIMITS.title),
    body: input.body.slice(0, LIMITS.body),
    tags: cleanTags(input.tags),
    favorite: input.favorite ?? prev?.favorite ?? false,
    createdAt: prev?.createdAt ?? input.createdAt,
  }) as JournalEntry
  const ok = await commit([{ c: 'journal', put: [rec] }, { c: 'drafts', del: [input.id ?? 'new'] }])
  return ok ? rec : null
}

export const toggleFavorite = (id: string) => {
  const e = data.journal.find((j) => j.id === id)
  if (!e) return Promise.resolve(false)
  return commit([{ c: 'journal', put: [{ ...e, favorite: !e.favorite, updatedAt: nowISO() }] }])
}

export const deleteJournal = (id: string) => commit([{ c: 'journal', del: [id] }, { c: 'drafts', del: [id] }])
export const restoreJournal = (e: JournalEntry) => commit([{ c: 'journal', put: [e] }])

export const getDraft = (id: string) => data.drafts.find((d) => d.id === id) ?? null
export const saveDraft = (d: Omit<JournalDraft, 'updatedAt'>) => commit([{ c: 'drafts', put: [{ ...d, tags: cleanTags(d.tags), updatedAt: nowISO() }] }])
export const discardDraft = (id: string) => commit([{ c: 'drafts', del: [id] }])

// ---------- mood ----------

export function saveMood(m: Omit<MoodCheckIn, 'id' | 'createdAt' | 'updatedAt'> & { id?: string; createdAt?: string }) {
  const rec = stamp({ ...m, note: m.note.slice(0, LIMITS.note), energy: m.energy && m.energy >= 1 && m.energy <= 5 ? Math.round(m.energy) : null }) as MoodCheckIn
  return commit([{ c: 'moods', put: [rec] }]).then((ok) => (ok ? rec : null))
}
export const deleteMood = (id: string) => commit([{ c: 'moods', del: [id] }])
export const restoreMood = (m: MoodCheckIn) => commit([{ c: 'moods', put: [m] }])

// ---------- solitude & breathing ----------

export function saveSolitude(s: Omit<SolitudeSession, 'id' | 'createdAt' | 'updatedAt'> & { id?: string; createdAt?: string }) {
  const rec = stamp(s) as SolitudeSession
  return commit([{ c: 'solitude', put: [rec] }]).then((ok) => (ok ? rec : null))
}
export function updateSolitudeReflection(id: string, reflection: string, reflectionMood: Mood | null) {
  const s = data.solitude.find((x) => x.id === id)
  if (!s) return Promise.resolve(false)
  return commit([{ c: 'solitude', put: [{ ...s, reflection: reflection.slice(0, LIMITS.reflection), reflectionMood, updatedAt: nowISO() }] }])
}
export const deleteSolitude = (id: string) => commit([{ c: 'solitude', del: [id] }])
export const restoreSolitude = (s: SolitudeSession) => commit([{ c: 'solitude', put: [s] }])

export function saveBreathing(b: Omit<BreathingSession, 'id' | 'createdAt' | 'updatedAt'>) {
  return commit([{ c: 'breathing', put: [stamp(b)] }])
}
export const deleteBreathing = (id: string) => commit([{ c: 'breathing', del: [id] }])
export const restoreBreathing = (b: BreathingSession) => commit([{ c: 'breathing', put: [b] }])

// ---------- thoughts ----------

export function addThought(text: string, category: ThoughtCategory) {
  const t = text.trim().slice(0, LIMITS.thought)
  if (!t) return Promise.resolve(false)
  return commit([{ c: 'thoughts', put: [stamp({ text: t, category, status: 'open', resolvedAt: '', journalId: '' })] }])
}
export function updateThought(id: string, patch: Partial<Pick<ThoughtItem, 'text' | 'category' | 'status' | 'journalId'>>) {
  const t = data.thoughts.find((x) => x.id === id)
  if (!t) return Promise.resolve(false)
  const next = { ...t, ...patch, updatedAt: nowISO() }
  if (patch.text !== undefined) {
    next.text = patch.text.trim().slice(0, LIMITS.thought)
    if (!next.text) return Promise.resolve(false)
  }
  if (patch.status) next.resolvedAt = patch.status === 'resolved' ? t.resolvedAt || nowISO() : patch.status === 'open' ? '' : t.resolvedAt
  return commit([{ c: 'thoughts', put: [next] }])
}
export const deleteThought = (id: string) => commit([{ c: 'thoughts', del: [id] }])
export const restoreThought = (t: ThoughtItem) => commit([{ c: 'thoughts', put: [t] }])

/** Copy a thought into a new journal entry and archive it from the parking lot. */
export async function moveThoughtToJournal(id: string): Promise<string | null> {
  const t = data.thoughts.find((x) => x.id === id)
  if (!t) return null
  const entry = stamp({ title: '', body: t.text, mood: null, tags: ['parking lot'], favorite: false, prompt: '' }) as JournalEntry
  const ok = await commit([{ c: 'journal', put: [entry] }, { c: 'thoughts', put: [{ ...t, status: 'archived', journalId: entry.id, updatedAt: nowISO() }] }])
  return ok ? entry.id : null
}

// ---------- intentions ----------

export function saveIntention(i: Pick<PersonalIntention, 'title' | 'note' | 'repeat'> & { id?: string }) {
  const title = i.title.trim().slice(0, LIMITS.intention)
  if (!title) return Promise.resolve(false)
  const prev = i.id ? data.intentions.find((x) => x.id === i.id) : undefined
  const rec = stamp({ completions: [], archived: false, ...prev, ...i, title, note: i.note.slice(0, LIMITS.intentionNote) }) as PersonalIntention
  return commit([{ c: 'intentions', put: [rec] }])
}

/** Mark done / not done for a day (default today). */
export function toggleIntentionDone(id: string, day = todayISO()) {
  const i = data.intentions.find((x) => x.id === id)
  if (!i) return Promise.resolve(false)
  const has = i.completions.includes(day)
  const completions = has ? i.completions.filter((d) => d !== day) : [...i.completions, day].sort()
  return commit([{ c: 'intentions', put: [{ ...i, completions, updatedAt: nowISO() }] }])
}
export function setIntentionArchived(id: string, archived: boolean) {
  const i = data.intentions.find((x) => x.id === id)
  if (!i) return Promise.resolve(false)
  if (archived && prefs.focus?.id === id) setPrefs({ focus: null })
  return commit([{ c: 'intentions', put: [{ ...i, archived, updatedAt: nowISO() }] }])
}
export function deleteIntention(id: string) {
  if (prefs.focus?.id === id) setPrefs({ focus: null })
  return commit([{ c: 'intentions', del: [id] }])
}
export const restoreIntention = (i: PersonalIntention) => commit([{ c: 'intentions', put: [i] }])

export function setFocus(id: string | null) {
  setPrefs({ focus: id ? { date: todayISO(), id } : null })
}

/** Today's focus intention, if one was chosen today and still exists. */
export function focusIntention(d: AppData, p: UserPreferences): PersonalIntention | null {
  if (!p.focus || p.focus.date !== todayISO()) return null
  return d.intentions.find((i) => i.id === p.focus!.id && !i.archived) ?? null
}

// ---------- whole-database operations ----------

export async function replaceData(next: AppData): Promise<boolean> {
  const prev = data
  data = next
  emit()
  try {
    await replaceAll(next)
    return true
  } catch {
    data = prev
    emit()
    return false
  }
}

/** Erase every record and preference. Nothing is kept. */
export async function clearAllData(): Promise<boolean> {
  const ok = await replaceData(emptyData())
  if (!ok) return false
  for (const k of Object.keys(localStorage)) if (k.startsWith('alone-space:')) localStorage.removeItem(k)
  prefs = { ...DEFAULT_PREFS }
  soundPrefs = { ...DEFAULT_SOUND_PREFS }
  emit()
  return true
}

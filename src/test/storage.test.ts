// @vitest-environment happy-dom
import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { buildBackup, mergeData, parseBackup } from '../storage/backup'
import { emptyData } from '../storage/db'
import { cleanPrefs, DEFAULT_PREFS, DEFAULT_SOUND_PREFS } from '../storage/prefs'
import { sanitizeData } from '../storage/validate'

async function fresh() {
  vi.resetModules()
  const store = await import('../services/store')
  await store.initStore()
  return store
}
async function restart() {
  ;(await import('../storage/db')).closeDB()
  return fresh()
}

describe('validation', () => {
  it('drops invalid records and keeps the newest duplicate', () => {
    const { data, dropped } = sanitizeData({
      journal: [
        { id: 'a', createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-01T10:00:00Z', title: 'Old', body: 'x', tags: ['#Calm', 'calm', 'Work'] },
        { id: 'a', createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-02T10:00:00Z', title: 'New', body: 'x' },
        { id: 'b', createdAt: 'nope', body: 'x' },
        { id: 'c', createdAt: '2026-12-01T10:00:00Z', title: ' ', body: '' },
        'garbage',
      ],
      moods: [{ id: 'm', createdAt: '2026-12-01T10:00:00Z', mood: 'joyful' }, { id: 'n', createdAt: '2026-12-01T10:00:00Z', mood: 'sad', energy: 9, influences: ['work', 'x', 'work'] }],
    })
    expect(data.journal).toHaveLength(1)
    expect(data.journal[0].title).toBe('New')
    expect(data.moods).toEqual([expect.objectContaining({ id: 'n', energy: 5, influences: ['work'] })])
    expect(dropped).toBe(5)
    expect(sanitizeData({ journal: [{ id: 'a', createdAt: '2026-12-01T10:00:00Z', body: 'x', tags: ['#Calm', 'calm', 'Work'] }] }).data.journal[0].tags).toEqual(['calm', 'work'])
  })
  it('cleans preferences', () => {
    expect(cleanPrefs({ theme: 'neon', defaultDuration: 999, reminderTime: '25:00', fontSize: 'large' })).toMatchObject({ theme: 'system', defaultDuration: 10, reminderTime: '20:30', fontSize: 'large' })
    expect(cleanPrefs(null)).toEqual(DEFAULT_PREFS)
  })
})

describe('backup', () => {
  const data = sanitizeData({ journal: [{ id: 'j', createdAt: '2026-12-01T10:00:00Z', title: 'T', body: 'secret' }], thoughts: [{ id: 't', createdAt: '2026-12-01T10:00:00Z', text: 'idea', category: 'ideas' }] }).data
  it('round-trips through JSON', () => {
    const text = JSON.stringify(buildBackup(data, { ...DEFAULT_PREFS, theme: 'sepia' }, DEFAULT_SOUND_PREFS))
    const res = parseBackup(text)
    expect(res.ok).toBe(true)
    if (!res.ok) return
    expect(res.data.journal[0].body).toBe('secret')
    expect(res.counts).toMatchObject({ journal: 1, thoughts: 1 })
    expect(res.preferences.theme).toBe('sepia')
  })
  it('rejects bad files with a clear reason', () => {
    expect(parseBackup('{not json')).toEqual({ ok: false, error: expect.stringContaining('not valid JSON') })
    expect(parseBackup('{"app":"other"}')).toEqual({ ok: false, error: expect.stringContaining('not an Alone Space backup') })
    expect(parseBackup('{"app":"alone-space","backupVersion":99,"data":{}}')).toEqual({ ok: false, error: expect.stringContaining('newer version') })
    expect(parseBackup('{"app":"alone-space","backupVersion":1}')).toEqual({ ok: false, error: expect.stringContaining('no data') })
  })
  it('merges with the newer record winning', () => {
    const cur = emptyData()
    cur.journal = [{ ...data.journal[0], body: 'local', updatedAt: '2026-12-05T00:00:00.000Z' }]
    const merged = mergeData(cur, data)
    expect(merged.journal[0].body).toBe('local')
    expect(merged.thoughts).toHaveLength(1)
  })
})

describe('store and IndexedDB', () => {
  beforeEach(async () => {
    localStorage.clear()
    ;(await import('../storage/db')).closeDB()
    await new Promise<void>((r) => {
      const req = indexedDB.deleteDatabase('alone-space')
      req.onsuccess = req.onerror = req.onblocked = () => r()
    })
  })

  it('journal entries persist after a restart; drafts are cleared on save', async () => {
    let s = await fresh()
    await s.saveDraft({ id: 'new', title: 'Draft', body: 'half a thought', mood: null, tags: [], prompt: '' })
    s = await restart()
    expect(s.getDraft('new')?.body).toBe('half a thought')
    const e = await s.saveJournal({ title: 'Evening', body: 'Calm evening', mood: 'peaceful', tags: ['Evening', 'evening'], prompt: '' })
    expect(e?.tags).toEqual(['evening'])
    expect(s.getDraft('new')).toBeNull()
    await s.toggleFavorite(e!.id)
    s = await restart()
    expect(s.getData().journal).toEqual([expect.objectContaining({ title: 'Evening', favorite: true })])
    expect(await s.saveJournal({ title: '', body: '   ', mood: null, tags: [], prompt: '' })).toBeNull()
  })

  it('mood check-ins, sessions, thoughts and intentions save correctly', async () => {
    let s = await fresh()
    await s.saveMood({ mood: 'tired', energy: 2, influences: ['sleep'], note: 'long day' })
    await s.saveSolitude({ category: 'quiet', label: '', plannedSec: 600, actualSec: 600, startedAt: new Date().toISOString(), endedAt: new Date().toISOString(), completed: true, sound: null, breathingGuide: false, reflection: '', reflectionMood: null })
    await s.addThought('Call the bank', 'responsibilities')
    await s.saveIntention({ title: 'Quiet mornings', note: '', repeat: 'daily' })
    const i = s.getData().intentions[0]
    await s.toggleIntentionDone(i.id, '2026-12-19')
    s.setFocus(i.id)
    s = await restart()
    const d = s.getData()
    expect(d.moods[0]).toMatchObject({ mood: 'tired', energy: 2, note: 'long day' })
    expect(d.solitude).toHaveLength(1)
    expect(d.intentions[0].completions).toEqual(['2026-12-19'])
    expect(s.focusIntention(d, s.getPrefs())?.id).toBe(i.id)
    const t = d.thoughts[0]
    const jid = await s.moveThoughtToJournal(t.id)
    expect(s.getData().journal.find((j) => j.id === jid)?.body).toBe('Call the bank')
    expect(s.getData().thoughts[0]).toMatchObject({ status: 'archived', journalId: jid })
    await s.deleteIntention(i.id)
    expect(s.getPrefs().focus).toBeNull()
  })

  it('preferences persist and clear-all removes everything', async () => {
    let s = await fresh()
    s.setPrefs({ theme: 'dark', onboarded: true })
    await s.saveMood({ mood: 'happy', energy: null, influences: [], note: '' })
    s = await restart()
    expect(s.getPrefs().theme).toBe('dark')
    expect(await s.clearAllData()).toBe(true)
    s = await restart()
    expect(s.getData().moods).toEqual([])
    expect(s.getPrefs()).toEqual(DEFAULT_PREFS)
  })

  it('creates the schema and records its version', async () => {
    await fresh()
    const { openDB, DB_VERSION } = await import('../storage/db')
    const db = await openDB()
    expect(db.version).toBe(DB_VERSION)
    expect([...db.objectStoreNames].sort()).toEqual(['breathing', 'drafts', 'intentions', 'journal', 'meta', 'moods', 'solitude', 'thoughts'])
  })
})

describe('solitude session service', () => {
  beforeEach(() => localStorage.clear())
  it('survives an app restart and saves the real time spent', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    const t0 = new Date(2026, 11, 19, 21, 0).getTime()
    vi.setSystemTime(t0)
    let s = await fresh()
    let sol = await import('../services/solitude')
    sol.startSession({ minutes: 10, category: 'reset', label: '', sound: null, breathingGuide: true })
    vi.setSystemTime(t0 + 120_000)
    sol.pauseSession()
    // The app is closed and reopened 5 minutes later.
    vi.setSystemTime(t0 + 420_000)
    s = await fresh()
    sol = await import('../services/solitude')
    expect(sol.getActive()).toMatchObject({ category: 'reset', breathingGuide: true })
    sol.resumeSession()
    vi.setSystemTime(t0 + 420_000 + 60_000)
    const rec = await sol.finishSession()
    expect(rec).toMatchObject({ actualSec: 180, plannedSec: 600, completed: false })
    expect(sol.getActive()).toBeNull()
    expect(s.getData().solitude).toHaveLength(1)
    vi.useRealTimers()
  })
})

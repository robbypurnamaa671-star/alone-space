import { describe, expect, it } from 'vitest'
import type { AppData, JournalEntry } from '../types/models'
import { emptyData } from '../storage/db'
import { BREATH_PATTERN_STEPS, breathAt, elapsedSec, endsAt, isFinished, pauseTimer, remainingSec, resumeTimer, startTimer } from '../utils/timer'
import { historyItems, insightLines, monthRange, recentCompletions, shiftRange, summarize, weekRange } from '../utils/insights'
import { emptyFilter, filterJournal } from '../utils/journal'
import { fmtClock, fmtMinutes, startOfWeek } from '../utils/date'
import { greeting } from '../utils/greeting'
import { renderLoop } from '../services/audio/generate'

const T0 = new Date(2026, 11, 14, 9, 0).getTime() // Monday 14 Dec 2026, 09:00 local
const iso = (ms: number) => new Date(ms).toISOString()

describe('timer', () => {
  it('counts wall-clock time, so backgrounding does not drift', () => {
    const t = startTimer(600, T0)
    expect(elapsedSec(t, T0 + 125_000)).toBe(125)
    // The app was in the background for 7 minutes: no ticks, still exact.
    expect(remainingSec(t, T0 + 420_000)).toBe(180)
    expect(isFinished(t, T0 + 600_000)).toBe(true)
    expect(elapsedSec(t, T0 + 9_999_999)).toBe(600)
  })
  it('excludes paused time', () => {
    let t = startTimer(300, T0)
    t = pauseTimer(t, T0 + 60_000)
    expect(elapsedSec(t, T0 + 200_000)).toBe(60)
    expect(endsAt(t)).toBeNull()
    t = resumeTimer(t, T0 + 200_000)
    expect(elapsedSec(t, T0 + 230_000)).toBe(90)
    expect(endsAt(t)).toBe(T0 + 140_000 + 300_000)
    expect(pauseTimer(pauseTimer(t, T0 + 240_000), T0 + 260_000).pausedAt).toBe(T0 + 240_000)
  })
  it('follows breathing patterns without long holds', () => {
    const steps = BREATH_PATTERN_STEPS.gentlepause
    expect(breathAt(steps, 0).phase).toBe('in')
    expect(breathAt(steps, 4.5).phase).toBe('pause')
    expect(breathAt(steps, 7).phase).toBe('out')
    expect(breathAt(steps, 12.5)).toMatchObject({ phase: 'in', cycle: 1 })
    for (const s of Object.values(BREATH_PATTERN_STEPS)) for (const st of s) if (st.phase === 'pause') expect(st.sec).toBeLessThanOrEqual(2)
  })
})

describe('formatting', () => {
  it('formats durations', () => {
    expect(fmtMinutes(85)).toBe('1 h 25 min')
    expect(fmtMinutes(10)).toBe('10 min')
    expect(fmtMinutes(0.3)).toBe('under 1 min')
    expect(fmtClock(65)).toBe('1:05')
    expect(fmtClock(3725)).toBe('1:02:05')
  })
  it('greets by time of day', () => {
    expect(greeting(new Date(2026, 0, 1, 8)).title).toBe('Good morning.')
    expect(greeting(new Date(2026, 0, 1, 14)).line).toBe('Your space is waiting.')
    expect(greeting(new Date(2026, 0, 1, 19)).line).toBe('Let your thoughts settle.')
  })
  it('weeks start on Monday', () => {
    expect(startOfWeek('2026-12-20')).toBe('2026-12-14')
    expect(weekRange('2026-12-16')).toEqual({ from: '2026-12-14', to: '2026-12-20' })
    expect(shiftRange(monthRange('2026-12-05'), 'month', -1)).toEqual({ from: '2026-11-01', to: '2026-11-30' })
  })
})

function sample(): AppData {
  const d = emptyData()
  const base = { createdAt: iso(T0), updatedAt: iso(T0) }
  d.solitude = [
    { id: 's1', ...base, category: 'reflection', label: '', plannedSec: 1800, actualSec: 1800, startedAt: iso(T0), endedAt: iso(T0 + 1800e3), completed: true, sound: null, breathingGuide: false, reflection: '', reflectionMood: null },
    { id: 's2', ...base, category: 'quiet', label: '', plannedSec: 3600, actualSec: 3300, startedAt: iso(T0 + 86400e3), endedAt: iso(T0 + 86400e3 + 3300e3), completed: false, sound: 'rain', breathingGuide: true, reflection: 'ok', reflectionMood: 'peaceful' },
    { id: 'old', ...base, category: 'quiet', label: '', plannedSec: 600, actualSec: 600, startedAt: iso(T0 - 10 * 86400e3), endedAt: iso(T0), completed: true, sound: null, breathingGuide: false, reflection: '', reflectionMood: null },
  ]
  d.moods = [
    { id: 'm1', ...base, mood: 'peaceful', energy: 4, influences: ['sleep'], note: '' },
    { id: 'm2', ...base, createdAt: iso(T0 + 3600e3), mood: 'peaceful', energy: 2, influences: ['sleep', 'work'], note: '' },
    { id: 'm3', ...base, createdAt: iso(T0 + 7200e3), mood: 'tired', energy: null, influences: [], note: '' },
  ]
  d.journal = [
    { id: 'j1', ...base, title: 'Morning', body: 'Quiet coffee by the window', mood: 'content', tags: ['morning'], favorite: true, prompt: '' },
    { id: 'j2', ...base, createdAt: iso(T0 + 2 * 86400e3), title: '', body: 'A heavy café day at work', mood: 'overwhelmed', tags: ['work'], favorite: false, prompt: '' },
  ]
  d.intentions = [{ id: 'i1', ...base, title: 'Quiet mornings', note: '', repeat: 'daily', completions: ['2026-12-14', '2026-12-15', '2026-12-01'], archived: false }]
  d.breathing = [{ id: 'b1', ...base, pattern: 'even', plannedSec: 180, actualSec: 180, startedAt: iso(T0), completed: true }]
  return d
}

describe('insights', () => {
  const week = weekRange('2026-12-16')
  it('summarises only the records in range', () => {
    const s = summarize(sample(), week)
    expect(s.solitudeMin).toBe(85)
    expect(s.solitudeCount).toBe(2)
    expect(s.solitudeCompleted).toBe(1)
    expect(s.reflectionSessions).toBe(1)
    expect(s.checkIns).toBe(3)
    expect(s.topMood).toBe('peaceful')
    expect(s.avgEnergy).toBe(3)
    expect(s.influenceCounts[0]).toEqual({ influence: 'sleep', count: 2 })
    expect(s.intentionCompletions).toBe(2)
    expect(s.journalCount).toBe(2)
    expect(s.breathingMin).toBe(3)
    expect(s.dailySolitude).toHaveLength(7)
    expect(s.dailySolitude[0].min).toBe(30)
  })
  it('writes plain statements from real numbers only', () => {
    const lines = insightLines(summarize(sample(), week), 'week')
    expect(lines).toContain('You spent 1 h 25 min in solitude this week.')
    expect(lines).toContain('Peaceful was your most frequently recorded mood this week.')
    expect(lines).toContain('You completed one reflection session this week.')
    expect(lines).toContain('You wrote 2 journal entries this week.')
    expect(insightLines(summarize(emptyData(), week), 'week')).toEqual([])
  })
  it('does not name a top mood when moods are tied', () => {
    const d = sample()
    d.moods = d.moods.filter((m) => m.id !== 'm2')
    expect(insightLines(summarize(d, week), 'week').join(' ')).toContain('spread across several moods')
  })
  it('shows the last 7 days of an intention', () => {
    const r = recentCompletions(['2026-12-14', '2026-12-16'], 7, '2026-12-16')
    expect(r.map((x) => x.done)).toEqual([false, false, false, false, true, false, true])
  })
  it('builds a combined, newest-first history', () => {
    const items = historyItems(sample(), week)
    expect(items.map((i) => i.kind)).toEqual(expect.arrayContaining(['solitude', 'journal', 'mood', 'breathing', 'intention']))
    expect(items.some((i) => i.id === 'old')).toBe(false)
    for (let i = 1; i < items.length; i++) expect(items[i - 1].at >= items[i].at).toBe(true)
  })
})

describe('journal search and filters', () => {
  const list = sample().journal as JournalEntry[]
  it('searches title, text and tags, ignoring accents', () => {
    expect(filterJournal(list, { ...emptyFilter(), q: 'cafe' }).map((e) => e.id)).toEqual(['j2'])
    expect(filterJournal(list, { ...emptyFilter(), q: 'MORNING quiet' }).map((e) => e.id)).toEqual(['j1'])
    expect(filterJournal(list, { ...emptyFilter(), q: 'nothing' })).toEqual([])
  })
  it('filters by mood, date, favorites and tag, in either order', () => {
    expect(filterJournal(list, { ...emptyFilter(), moods: ['overwhelmed'] }).map((e) => e.id)).toEqual(['j2'])
    expect(filterJournal(list, { ...emptyFilter(), from: '2026-12-15' }).map((e) => e.id)).toEqual(['j2'])
    expect(filterJournal(list, { ...emptyFilter(), to: '2026-12-14' }).map((e) => e.id)).toEqual(['j1'])
    expect(filterJournal(list, { ...emptyFilter(), favorites: true }).map((e) => e.id)).toEqual(['j1'])
    expect(filterJournal(list, { ...emptyFilter(), tag: 'work' }).map((e) => e.id)).toEqual(['j2'])
    expect(filterJournal(list, emptyFilter()).map((e) => e.id)).toEqual(['j2', 'j1'])
    expect(filterJournal(list, { ...emptyFilter(), order: 'oldest' }).map((e) => e.id)).toEqual(['j1', 'j2'])
  })
})

describe('ambient sound generation', () => {
  it('renders deterministic, normalised, seamless loops', () => {
    const sr = 8000
    for (const id of ['rain', 'ocean', 'fireplace', 'night'] as const) {
      const [l, r] = renderLoop(id, sr, 4)
      expect(l.length).toBe(4 * sr)
      expect(r.length).toBe(4 * sr)
      let peak = 0
      for (let i = 0; i < l.length; i++) peak = Math.max(peak, Math.abs(l[i]), Math.abs(r[i]))
      expect(peak).toBeLessThanOrEqual(0.8501)
      expect(peak).toBeGreaterThan(0.5)
      expect(Number.isFinite(l[100])).toBe(true)
      const [l2] = renderLoop(id, sr, 4)
      expect(l2[1234]).toBe(l[1234])
    }
  })
})

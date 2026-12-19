// Insight calculations. Everything here is computed from the user's own records,
// in the device's time zone. Nothing is estimated, invented or interpreted.
import { CATEGORY_INFO, INFLUENCE_LABEL, MOOD_INFO } from '../content/labels'
import { MOODS, type AppData, type Influence, type Mood } from '../types/models'
import { addDays, addMonths, dayOf, eachDay, endOfMonth, fmtMinutes, startOfMonth, startOfWeek, todayISO } from './date'

export interface Range {
  from: string
  to: string
}

export const weekRange = (iso = todayISO()): Range => ({ from: startOfWeek(iso), to: addDays(startOfWeek(iso), 6) })
export const monthRange = (iso = todayISO()): Range => ({ from: startOfMonth(iso), to: endOfMonth(iso) })
export const shiftRange = (r: Range, kind: 'week' | 'month', n: number): Range => (kind === 'week' ? weekRange(addDays(r.from, 7 * n)) : monthRange(addMonths(r.from, n)))
export const inRange = (ts: string, r: Range) => {
  const d = dayOf(ts)
  return d >= r.from && d <= r.to
}

export interface Summary {
  solitudeMin: number
  solitudeCount: number
  solitudeCompleted: number
  reflectionSessions: number
  breathingMin: number
  breathingCount: number
  journalCount: number
  checkIns: number
  moodCounts: { mood: Mood; count: number }[]
  topMood: Mood | null
  avgEnergy: number | null
  influenceCounts: { influence: Influence; count: number }[]
  intentionCompletions: number
  thoughtsCaptured: number
  thoughtsResolved: number
  dailySolitude: { day: string; min: number }[]
  topCategory: string | null
}

export function summarize(d: AppData, r: Range): Summary {
  const sol = d.solitude.filter((s) => inRange(s.startedAt, r))
  const br = d.breathing.filter((b) => inRange(b.startedAt, r))
  const moods = d.moods.filter((m) => inRange(m.createdAt, r))
  const counts = new Map<Mood, number>()
  for (const m of moods) counts.set(m.mood, (counts.get(m.mood) ?? 0) + 1)
  // Ties are broken by the order of the mood list, so the result is stable.
  const moodCounts = MOODS.map((mood) => ({ mood, count: counts.get(mood) ?? 0 })).filter((x) => x.count > 0).sort((a, b) => b.count - a.count)
  const energies = moods.map((m) => m.energy).filter((e): e is number => e !== null)
  const inf = new Map<Influence, number>()
  for (const m of moods) for (const i of m.influences) inf.set(i, (inf.get(i) ?? 0) + 1)
  const cat = new Map<string, number>()
  for (const s of sol) cat.set(s.category, (cat.get(s.category) ?? 0) + s.actualSec)
  const topCat = [...cat.entries()].sort((a, b) => b[1] - a[1])[0]
  const days = eachDay(r.from, r.to)
  const perDay = new Map<string, number>()
  for (const s of sol) perDay.set(dayOf(s.startedAt), (perDay.get(dayOf(s.startedAt)) ?? 0) + s.actualSec / 60)
  return {
    solitudeMin: sol.reduce((a, s) => a + s.actualSec, 0) / 60,
    solitudeCount: sol.length,
    solitudeCompleted: sol.filter((s) => s.completed).length,
    reflectionSessions: sol.filter((s) => s.category === 'reflection').length,
    breathingMin: br.reduce((a, b) => a + b.actualSec, 0) / 60,
    breathingCount: br.length,
    journalCount: d.journal.filter((j) => inRange(j.createdAt, r)).length,
    checkIns: moods.length,
    moodCounts,
    topMood: moodCounts[0]?.mood ?? null,
    avgEnergy: energies.length ? energies.reduce((a, b) => a + b, 0) / energies.length : null,
    influenceCounts: [...inf.entries()].map(([influence, count]) => ({ influence, count })).sort((a, b) => b.count - a.count),
    intentionCompletions: d.intentions.reduce((a, i) => a + i.completions.filter((c) => c >= r.from && c <= r.to).length, 0),
    thoughtsCaptured: d.thoughts.filter((t) => inRange(t.createdAt, r)).length,
    thoughtsResolved: d.thoughts.filter((t) => t.resolvedAt && inRange(t.resolvedAt, r)).length,
    dailySolitude: days.map((day) => ({ day, min: perDay.get(day) ?? 0 })),
    topCategory: topCat ? CATEGORY_INFO[topCat[0] as keyof typeof CATEGORY_INFO].label : null,
  }
}

const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`
const numWord = (n: number) => (['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][n] ?? String(n))

/** Plain statements of fact from the summary. Empty when there is nothing to say. */
export function insightLines(s: Summary, period: 'week' | 'month' | 'period'): string[] {
  const when = period === 'period' ? 'in this period' : `this ${period}`
  const out: string[] = []
  if (s.solitudeMin >= 1) out.push(`You spent ${fmtMinutes(s.solitudeMin)} in solitude ${when}.`)
  if (s.topMood) {
    const tie = s.moodCounts.length > 1 && s.moodCounts[1].count === s.moodCounts[0].count
    out.push(tie ? `Your check-ins ${when} were spread across several moods.` : `${MOOD_INFO[s.topMood].label} was your most frequently recorded mood ${when}.`)
  }
  if (s.reflectionSessions > 0) out.push(`You completed ${numWord(s.reflectionSessions)} reflection ${s.reflectionSessions === 1 ? 'session' : 'sessions'} ${when}.`)
  if (s.journalCount > 0) out.push(`You wrote ${plural(s.journalCount, 'journal entry', 'journal entries')} ${when}.`)
  if (s.breathingMin >= 1) out.push(`You spent ${fmtMinutes(s.breathingMin)} in Breathing Space ${when}.`)
  if (s.intentionCompletions > 0) out.push(`You followed through on your intentions ${plural(s.intentionCompletions, 'time')} ${when}.`)
  if (s.thoughtsResolved > 0) out.push(`You marked ${plural(s.thoughtsResolved, 'parked thought')} as resolved ${when}.`)
  if (s.influenceCounts.length) out.push(`${INFLUENCE_LABEL[s.influenceCounts[0].influence]} came up most often in your check-ins ${when}.`)
  return out
}

/** How many of the last `days` days (including today) an intention was completed. */
export function recentCompletions(completions: string[], days = 7, today = todayISO()): { day: string; done: boolean }[] {
  const set = new Set(completions)
  return Array.from({ length: days }, (_, i) => addDays(today, i - days + 1)).map((day) => ({ day, done: set.has(day) }))
}

export interface TodaySummary {
  solitudeMin: number
  journal: number
  checkIns: number
  breathingMin: number
  intentionsDone: number
}

export function todaySummary(d: AppData, today = todayISO()): TodaySummary {
  const r = { from: today, to: today }
  return {
    solitudeMin: d.solitude.filter((s) => inRange(s.startedAt, r)).reduce((a, s) => a + s.actualSec, 0) / 60,
    journal: d.journal.filter((j) => inRange(j.createdAt, r)).length,
    checkIns: d.moods.filter((m) => inRange(m.createdAt, r)).length,
    breathingMin: d.breathing.filter((b) => inRange(b.startedAt, r)).reduce((a, b) => a + b.actualSec, 0) / 60,
    intentionsDone: d.intentions.filter((i) => i.completions.includes(today)).length,
  }
}

// ---------- history timeline ----------

export type HistoryKind = 'solitude' | 'journal' | 'mood' | 'intention' | 'breathing'
export interface HistoryItem {
  kind: HistoryKind
  id: string
  at: string
  title: string
  sub: string
}

export function historyItems(d: AppData, r: Range | null): HistoryItem[] {
  const ok = (ts: string) => !r || inRange(ts, r)
  const out: HistoryItem[] = []
  for (const s of d.solitude) if (ok(s.startedAt))
    out.push({ kind: 'solitude', id: s.id, at: s.startedAt, title: s.category === 'custom' && s.label ? s.label : CATEGORY_INFO[s.category].label, sub: `${fmtMinutes(s.actualSec / 60)}${s.completed ? '' : ' · ended early'}${s.reflection ? ' · reflection' : ''}` })
  for (const j of d.journal) if (ok(j.createdAt))
    out.push({ kind: 'journal', id: j.id, at: j.createdAt, title: j.title || 'Untitled entry', sub: j.mood ? MOOD_INFO[j.mood].label : 'Journal entry' })
  for (const m of d.moods) if (ok(m.createdAt))
    out.push({ kind: 'mood', id: m.id, at: m.createdAt, title: MOOD_INFO[m.mood].label, sub: m.energy ? `Energy ${m.energy} of 5` : 'Mood check-in' })
  for (const b of d.breathing) if (ok(b.startedAt))
    out.push({ kind: 'breathing', id: b.id, at: b.startedAt, title: 'Breathing Space', sub: fmtMinutes(b.actualSec / 60) })
  for (const i of d.intentions)
    for (const day of i.completions) {
      // Completion days have no time of day; place them at noon so they sort sensibly.
      const at = new Date(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10), 12).toISOString()
      if (ok(at)) out.push({ kind: 'intention', id: `${i.id}:${day}`, at, title: i.title, sub: 'Intention completed' })
    }
  return out.sort((a, b) => b.at.localeCompare(a.at))
}

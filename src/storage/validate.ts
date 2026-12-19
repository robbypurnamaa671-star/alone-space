// Record validation. Used when loading from IndexedDB and when importing a backup:
// invalid records are dropped (and counted), valid ones are normalised.
import {
  BREATH_PATTERNS, COLLECTIONS, INFLUENCES, MOODS, SESSION_CATEGORIES, SOUND_IDS, THOUGHT_CATEGORIES,
  type AppData, type BreathingSession, type JournalDraft, type JournalEntry, type MoodCheckIn, type PersonalIntention,
  type SolitudeSession, type ThoughtItem,
} from '../types/models'
import { isISODate } from '../utils/date'
import { emptyData } from './db'

export const LIMITS = { title: 120, body: 50000, tag: 30, tags: 12, note: 1000, thought: 1000, intention: 120, intentionNote: 500, reflection: 5000, label: 40 }

type R = Record<string, unknown>
const isObj = (v: unknown): v is R => !!v && typeof v === 'object' && !Array.isArray(v)
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '')
const isTs = (v: unknown): v is string => typeof v === 'string' && v.length >= 10 && !Number.isNaN(Date.parse(v))
const ts = (v: unknown, d: string) => (isTs(v) ? new Date(v).toISOString() : d)
const oneOf = <T extends string>(v: unknown, list: readonly T[]): T | null => (list.includes(v as T) ? (v as T) : null)
const id = (v: unknown) => (typeof v === 'string' && v.length > 0 && v.length <= 64 ? v : null)
const num = (v: unknown, lo: number, hi: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : null)

export function cleanTags(v: unknown): string[] {
  if (!Array.isArray(v)) return []
  const out: string[] = []
  for (const t of v) {
    if (typeof t !== 'string') continue
    const s = t.trim().replace(/^#/, '').replace(/\s+/g, ' ').slice(0, LIMITS.tag).toLowerCase()
    if (s && !out.includes(s)) out.push(s)
    if (out.length >= LIMITS.tags) break
  }
  return out
}

function base(r: R) {
  const i = id(r.id)
  if (!i || !isTs(r.createdAt)) return null
  const createdAt = new Date(r.createdAt as string).toISOString()
  return { id: i, createdAt, updatedAt: ts(r.updatedAt, createdAt) }
}

export function cleanJournal(r: unknown): JournalEntry | null {
  if (!isObj(r)) return null
  const b = base(r)
  const body = str(r.body, LIMITS.body)
  const title = str(r.title, LIMITS.title)
  if (!b || (!body.trim() && !title.trim())) return null
  return { ...b, title, body, mood: oneOf(r.mood, MOODS), tags: cleanTags(r.tags), favorite: r.favorite === true, prompt: str(r.prompt, 300) }
}

export function cleanMood(r: unknown): MoodCheckIn | null {
  if (!isObj(r)) return null
  const b = base(r)
  const mood = oneOf(r.mood, MOODS)
  if (!b || !mood) return null
  const e = num(r.energy, 1, 5)
  const influences = Array.isArray(r.influences) ? [...new Set(r.influences.filter((x) => INFLUENCES.includes(x as never)))] as MoodCheckIn['influences'] : []
  return { ...b, mood, energy: e === null ? null : Math.round(e), influences, note: str(r.note, LIMITS.note) }
}

export function cleanSolitude(r: unknown): SolitudeSession | null {
  if (!isObj(r)) return null
  const b = base(r)
  const category = oneOf(r.category, SESSION_CATEGORIES)
  const planned = num(r.plannedSec, 1, 86400)
  const actual = num(r.actualSec, 0, 86400)
  if (!b || !category || planned === null || actual === null) return null
  return {
    ...b, category, label: str(r.label, LIMITS.label), plannedSec: Math.round(planned), actualSec: Math.round(Math.min(actual, planned)),
    startedAt: ts(r.startedAt, b.createdAt), endedAt: ts(r.endedAt, b.createdAt), completed: r.completed === true,
    sound: oneOf(r.sound, SOUND_IDS), breathingGuide: r.breathingGuide === true, reflection: str(r.reflection, LIMITS.reflection), reflectionMood: oneOf(r.reflectionMood, MOODS),
  }
}

export function cleanBreathing(r: unknown): BreathingSession | null {
  if (!isObj(r)) return null
  const b = base(r)
  const pattern = oneOf(r.pattern, BREATH_PATTERNS)
  const planned = num(r.plannedSec, 1, 7200)
  const actual = num(r.actualSec, 0, 7200)
  if (!b || !pattern || planned === null || actual === null) return null
  return { ...b, pattern, plannedSec: Math.round(planned), actualSec: Math.round(Math.min(actual, planned)), startedAt: ts(r.startedAt, b.createdAt), completed: r.completed === true }
}

export function cleanThought(r: unknown): ThoughtItem | null {
  if (!isObj(r)) return null
  const b = base(r)
  const text = str(r.text, LIMITS.thought).trim()
  const category = oneOf(r.category, THOUGHT_CATEGORIES)
  if (!b || !text || !category) return null
  return { ...b, text, category, status: oneOf(r.status, ['open', 'resolved', 'archived'] as const) ?? 'open', resolvedAt: isTs(r.resolvedAt) ? (r.resolvedAt as string) : '', journalId: str(r.journalId, 64) }
}

export function cleanIntention(r: unknown): PersonalIntention | null {
  if (!isObj(r)) return null
  const b = base(r)
  const title = str(r.title, LIMITS.intention).trim()
  if (!b || !title) return null
  const completions = Array.isArray(r.completions) ? [...new Set(r.completions.filter(isISODate))].sort() : []
  return { ...b, title, note: str(r.note, LIMITS.intentionNote), repeat: r.repeat === 'once' ? 'once' : 'daily', completions: completions.slice(-1000), archived: r.archived === true }
}

export function cleanDraft(r: unknown): JournalDraft | null {
  if (!isObj(r)) return null
  const i = id(r.id)
  if (!i) return null
  return { id: i, title: str(r.title, LIMITS.title), body: str(r.body, LIMITS.body), mood: oneOf(r.mood, MOODS), tags: cleanTags(r.tags), prompt: str(r.prompt, 300), updatedAt: ts(r.updatedAt, new Date().toISOString()) }
}

const cleaners = {
  journal: cleanJournal, moods: cleanMood, solitude: cleanSolitude, breathing: cleanBreathing,
  thoughts: cleanThought, intentions: cleanIntention, drafts: cleanDraft,
} as const

/** Validate every collection. Duplicate ids keep the most recently updated record. */
export function sanitizeData(raw: unknown): { data: AppData; dropped: number } {
  const src = isObj(raw) ? raw : {}
  const data = emptyData()
  let dropped = 0
  for (const c of COLLECTIONS) {
    const list = Array.isArray(src[c]) ? (src[c] as unknown[]) : []
    const byId = new Map<string, { id: string; updatedAt: string }>()
    for (const item of list) {
      const rec = (cleaners[c] as (x: unknown) => { id: string; updatedAt: string } | null)(item)
      if (!rec) {
        dropped++
        continue
      }
      const prev = byId.get(rec.id)
      if (prev) dropped++
      if (!prev || prev.updatedAt < rec.updatedAt) byId.set(rec.id, rec)
    }
    ;(data as unknown as Record<string, unknown>)[c] = [...byId.values()]
  }
  return { data, dropped }
}

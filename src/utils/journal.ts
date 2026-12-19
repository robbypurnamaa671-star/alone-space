import type { JournalEntry, Mood } from '../types/models'
import { dayOf } from './date'

export interface JournalFilter {
  q: string
  moods: Mood[]
  from: string
  to: string
  favorites: boolean
  tag: string
  order: 'newest' | 'oldest'
}

export const emptyFilter = (): JournalFilter => ({ q: '', moods: [], from: '', to: '', favorites: false, tag: '', order: 'newest' })

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

/** Every word of the query must appear in the title, text or tags. */
export function filterJournal(list: JournalEntry[], f: JournalFilter): JournalEntry[] {
  const words = norm(f.q).split(/\s+/).filter(Boolean)
  const out = list.filter((e) => {
    if (f.favorites && !e.favorite) return false
    if (f.moods.length && (!e.mood || !f.moods.includes(e.mood))) return false
    if (f.tag && !e.tags.includes(f.tag)) return false
    const d = dayOf(e.createdAt)
    if (f.from && d < f.from) return false
    if (f.to && d > f.to) return false
    if (words.length) {
      const hay = norm(`${e.title} ${e.body} ${e.tags.join(' ')}`)
      if (!words.every((w) => hay.includes(w))) return false
    }
    return true
  })
  return out.sort((a, b) => (f.order === 'newest' ? b.createdAt.localeCompare(a.createdAt) : a.createdAt.localeCompare(b.createdAt)))
}

export function allTags(list: JournalEntry[]): string[] {
  const m = new Map<string, number>()
  for (const e of list) for (const t of e.tags) m.set(t, (m.get(t) ?? 0) + 1)
  return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([t]) => t)
}

export function excerpt(body: string, n = 140): string {
  const s = body.replace(/\s+/g, ' ').trim()
  return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s
}

export const wordCount = (s: string) => (s.trim() ? s.trim().split(/\s+/).length : 0)

// JSON backup export and import. The file is plain, readable JSON and is never
// encrypted: whoever has the file can read it.
import { COLLECTIONS, type AppData, type SoundPreferences, type UserPreferences } from '../types/models'
import { cleanPrefs, cleanSoundPrefs } from './prefs'
import { sanitizeData } from './validate'

export const BACKUP_APP = 'alone-space'
export const BACKUP_VERSION = 1

export interface BackupFile {
  app: typeof BACKUP_APP
  backupVersion: number
  exportedAt: string
  data: AppData
  preferences: UserPreferences
  soundPreferences: SoundPreferences
}

export function buildBackup(data: AppData, preferences: UserPreferences, soundPreferences: SoundPreferences, now = new Date()): BackupFile {
  // Drafts are work in progress and are left out of backups.
  return { app: BACKUP_APP, backupVersion: BACKUP_VERSION, exportedAt: now.toISOString(), data: { ...data, drafts: [] }, preferences, soundPreferences }
}

export function backupFilename(now = new Date()) {
  const p = (n: number) => String(n).padStart(2, '0')
  return `alone-space-backup-${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}.json`
}

/** Older backup formats are upgraded here, one version at a time. */
const backupMigrations: Record<number, (b: Record<string, unknown>) => Record<string, unknown>> = {}

export type ParsedBackup =
  | { ok: true; data: AppData; preferences: UserPreferences; soundPreferences: SoundPreferences; exportedAt: string; dropped: number; counts: Record<string, number> }
  | { ok: false; error: string }

export function parseBackup(text: string): ParsedBackup {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, error: 'This file is not valid JSON.' }
  }
  if (!raw || typeof raw !== 'object' || (raw as Record<string, unknown>).app !== BACKUP_APP) return { ok: false, error: 'This is not an Alone Space backup file.' }
  let b = raw as Record<string, unknown>
  let v = Number(b.backupVersion)
  if (!Number.isInteger(v) || v < 1) return { ok: false, error: 'The backup version is missing or invalid.' }
  if (v > BACKUP_VERSION) return { ok: false, error: 'This backup was made by a newer version of Alone Space. Update the app, then try again.' }
  while (v < BACKUP_VERSION) {
    b = backupMigrations[v](b)
    v++
  }
  if (!b.data || typeof b.data !== 'object') return { ok: false, error: 'The backup contains no data.' }
  const { data, dropped } = sanitizeData({ ...(b.data as object), drafts: [] })
  const counts = Object.fromEntries(COLLECTIONS.filter((c) => c !== 'drafts').map((c) => [c, data[c].length]))
  return {
    ok: true, data, dropped, counts,
    preferences: cleanPrefs(b.preferences),
    soundPreferences: cleanSoundPrefs(b.soundPreferences),
    exportedAt: typeof b.exportedAt === 'string' ? b.exportedAt : '',
  }
}

/** Merge: records from the backup are added; for the same id the newer one wins. */
export function mergeData(cur: AppData, inc: AppData): AppData {
  const out = { ...cur }
  for (const c of COLLECTIONS) {
    const map = new Map((cur[c] as { id: string; updatedAt: string }[]).map((r) => [r.id, r]))
    for (const r of inc[c] as { id: string; updatedAt: string }[]) {
      const prev = map.get(r.id)
      if (!prev || prev.updatedAt < r.updatedAt) map.set(r.id, r)
    }
    ;(out as Record<string, unknown>)[c] = [...map.values()]
  }
  return out
}

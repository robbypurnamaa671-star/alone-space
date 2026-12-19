// Lightweight preferences in localStorage, validated on every read.
import { BREATH_PATTERNS, SESSION_CATEGORIES, SOUND_IDS, type SoundPreferences, type UserPreferences } from '../types/models'
import { isISODate } from '../utils/date'

export const PREFS_KEY = 'alone-space:prefs'
export const SOUND_PREFS_KEY = 'alone-space:sound'
export const ACTIVE_SOLITUDE_KEY = 'alone-space:active-solitude'

export const DEFAULT_PREFS: UserPreferences = {
  theme: 'system',
  fontSize: 'default',
  reducedMotion: false,
  defaultDuration: 10,
  defaultCategory: 'quiet',
  breathingGuideDefault: false,
  breathingPattern: 'longexhale',
  breathingMinutes: 3,
  breathingSoundCues: false,
  completionChime: true,
  reminderEnabled: false,
  reminderTime: '20:30',
  sessionEndNotification: false,
  appLock: false,
  onboarded: false,
  focus: null,
}

export const DEFAULT_SOUND_PREFS: SoundPreferences = { defaultSound: null, volume: 0.6, backgroundPlayback: true, lastSound: 'rain' }

const obj = (raw: unknown) => (raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {})
const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d)
const intIn = (v: unknown, lo: number, hi: number, d: number) => (Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi ? (v as number) : d)
const oneOf = <T extends string>(v: unknown, list: readonly T[], d: T): T => (list.includes(v as T) ? (v as T) : d)

export function cleanPrefs(raw: unknown): UserPreferences {
  const r = obj(raw)
  const d = DEFAULT_PREFS
  const f = obj(r.focus)
  return {
    theme: oneOf(r.theme, ['system', 'light', 'dark', 'sepia'] as const, d.theme),
    fontSize: oneOf(r.fontSize, ['small', 'default', 'large', 'xlarge'] as const, d.fontSize),
    reducedMotion: bool(r.reducedMotion, d.reducedMotion),
    defaultDuration: intIn(r.defaultDuration, 1, 180, d.defaultDuration),
    defaultCategory: oneOf(r.defaultCategory, SESSION_CATEGORIES, d.defaultCategory),
    breathingGuideDefault: bool(r.breathingGuideDefault, d.breathingGuideDefault),
    breathingPattern: oneOf(r.breathingPattern, BREATH_PATTERNS, d.breathingPattern),
    breathingMinutes: intIn(r.breathingMinutes, 1, 30, d.breathingMinutes),
    breathingSoundCues: bool(r.breathingSoundCues, d.breathingSoundCues),
    completionChime: bool(r.completionChime, d.completionChime),
    reminderEnabled: bool(r.reminderEnabled, d.reminderEnabled),
    reminderTime: typeof r.reminderTime === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(r.reminderTime) ? r.reminderTime : d.reminderTime,
    sessionEndNotification: bool(r.sessionEndNotification, d.sessionEndNotification),
    appLock: bool(r.appLock, d.appLock),
    onboarded: r.onboarded === true,
    focus: isISODate(f.date) && typeof f.id === 'string' && f.id ? { date: f.date, id: f.id } : null,
  }
}

export function cleanSoundPrefs(raw: unknown): SoundPreferences {
  const r = obj(raw)
  const d = DEFAULT_SOUND_PREFS
  return {
    defaultSound: r.defaultSound === null ? null : oneOf(r.defaultSound, SOUND_IDS, d.defaultSound as never) ?? null,
    volume: typeof r.volume === 'number' && r.volume >= 0 && r.volume <= 1 ? r.volume : d.volume,
    backgroundPlayback: bool(r.backgroundPlayback, d.backgroundPlayback),
    lastSound: oneOf(r.lastSound, SOUND_IDS, d.lastSound),
  }
}

export function readJSON(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null')
  } catch {
    return null
  }
}

export function writeJSON(key: string, v: unknown): boolean {
  try {
    if (v === null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(v))
    return true
  } catch {
    return false
  }
}

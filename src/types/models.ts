// Typed data models. Every stored record has a unique id plus creation and
// modification timestamps (ISO 8601, UTC). Dates used for grouping are derived
// from these timestamps in the device's local time zone.

export const MOODS = ['peaceful', 'happy', 'content', 'neutral', 'tired', 'overwhelmed', 'sad', 'anxious', 'frustrated'] as const
export type Mood = (typeof MOODS)[number]

export const INFLUENCES = ['sleep', 'work', 'relationships', 'social', 'personal_time', 'exercise', 'environment', 'other'] as const
export type Influence = (typeof INFLUENCES)[number]

export const SESSION_CATEGORIES = ['quiet', 'thinking', 'meditation', 'detox', 'reset', 'reflection', 'custom'] as const
export type SessionCategory = (typeof SESSION_CATEGORIES)[number]

export const THOUGHT_CATEGORIES = ['worries', 'ideas', 'responsibilities', 'personal', 'questions', 'remember'] as const
export type ThoughtCategory = (typeof THOUGHT_CATEGORIES)[number]

export const SOUND_IDS = ['rain', 'forest', 'ocean', 'night', 'fireplace', 'wind', 'whitenoise'] as const
export type SoundId = (typeof SOUND_IDS)[number]

export const BREATH_PATTERNS = ['even', 'longexhale', 'gentlepause'] as const
export type BreathPattern = (typeof BREATH_PATTERNS)[number]

interface Base {
  id: string
  createdAt: string
  updatedAt: string
}

export interface JournalEntry extends Base {
  title: string
  body: string
  mood: Mood | null
  tags: string[]
  favorite: boolean
  /** The prompt the user chose to write from, if any. */
  prompt: string
}

export interface MoodCheckIn extends Base {
  mood: Mood
  /** 1–5, or null when skipped. */
  energy: number | null
  influences: Influence[]
  note: string
}

export interface SolitudeSession extends Base {
  category: SessionCategory
  /** Name for a custom session. */
  label: string
  plannedSec: number
  actualSec: number
  startedAt: string
  endedAt: string
  /** True when the full planned time elapsed. */
  completed: boolean
  sound: SoundId | null
  breathingGuide: boolean
  reflection: string
  reflectionMood: Mood | null
}

export interface BreathingSession extends Base {
  pattern: BreathPattern
  plannedSec: number
  actualSec: number
  startedAt: string
  completed: boolean
}

export interface ThoughtItem extends Base {
  text: string
  category: ThoughtCategory
  status: 'open' | 'resolved' | 'archived'
  resolvedAt: string
  /** Journal entry this thought was moved into. */
  journalId: string
}

export interface PersonalIntention extends Base {
  title: string
  note: string
  repeat: 'daily' | 'once'
  /** Local dates (YYYY-MM-DD) on which it was marked complete. */
  completions: string[]
  archived: boolean
}

/** Autosaved journal text. id is 'new' or the id of the entry being edited. */
export interface JournalDraft {
  id: string
  title: string
  body: string
  mood: Mood | null
  tags: string[]
  prompt: string
  updatedAt: string
}

export const COLLECTIONS = ['journal', 'moods', 'solitude', 'breathing', 'thoughts', 'intentions', 'drafts'] as const
export type CollectionName = (typeof COLLECTIONS)[number]

export interface AppData {
  journal: JournalEntry[]
  moods: MoodCheckIn[]
  solitude: SolitudeSession[]
  breathing: BreathingSession[]
  thoughts: ThoughtItem[]
  intentions: PersonalIntention[]
  drafts: JournalDraft[]
}

export type ThemeChoice = 'system' | 'light' | 'dark' | 'sepia'
export type FontSize = 'small' | 'default' | 'large' | 'xlarge'

export interface UserPreferences {
  theme: ThemeChoice
  fontSize: FontSize
  reducedMotion: boolean
  /** Minutes. */
  defaultDuration: number
  defaultCategory: SessionCategory
  breathingGuideDefault: boolean
  breathingPattern: BreathPattern
  breathingMinutes: number
  breathingSoundCues: boolean
  completionChime: boolean
  reminderEnabled: boolean
  /** 'HH:MM' local time. */
  reminderTime: string
  sessionEndNotification: boolean
  appLock: boolean
  onboarded: boolean
  /** Today's focus intention: { date, id } or null. */
  focus: { date: string; id: string } | null
}

export interface SoundPreferences {
  /** Sound used by Solitude Sessions by default (null = silence). */
  defaultSound: SoundId | null
  /** 0–1. */
  volume: number
  backgroundPlayback: boolean
  lastSound: SoundId
}

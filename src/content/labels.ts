import type { BreathPattern, Influence, Mood, SessionCategory, SoundId, ThoughtCategory } from '../types/models'

// Each mood has a word and its own symbol, so a mood is never shown by colour alone.
export const MOOD_INFO: Record<Mood, { label: string; symbol: string; tone: string }> = {
  peaceful: { label: 'Peaceful', symbol: '◌', tone: 'var(--m-peaceful)' },
  happy: { label: 'Happy', symbol: '☀', tone: 'var(--m-happy)' },
  content: { label: 'Content', symbol: '◡', tone: 'var(--m-content)' },
  neutral: { label: 'Neutral', symbol: '—', tone: 'var(--m-neutral)' },
  tired: { label: 'Tired', symbol: '☾', tone: 'var(--m-tired)' },
  overwhelmed: { label: 'Overwhelmed', symbol: '≋', tone: 'var(--m-overwhelmed)' },
  sad: { label: 'Sad', symbol: '◠', tone: 'var(--m-sad)' },
  anxious: { label: 'Anxious', symbol: '∿', tone: 'var(--m-anxious)' },
  frustrated: { label: 'Frustrated', symbol: '⋈', tone: 'var(--m-frustrated)' },
}

export const INFLUENCE_LABEL: Record<Influence, string> = {
  sleep: 'Sleep',
  work: 'Work',
  relationships: 'Relationships',
  social: 'Social interaction',
  personal_time: 'Personal time',
  exercise: 'Exercise',
  environment: 'Environment',
  other: 'Other',
}

export const ENERGY_LABEL = ['', 'Very low', 'Low', 'Moderate', 'Good', 'High']

export const CATEGORY_INFO: Record<SessionCategory, { label: string; hint: string }> = {
  quiet: { label: 'Quiet Time', hint: 'Simply be, with nothing to do.' },
  thinking: { label: 'Deep Thinking', hint: 'Give one question your full attention.' },
  meditation: { label: 'Meditation', hint: 'Rest your attention on the breath or the present moment.' },
  detox: { label: 'Digital Detox', hint: 'Put the phone face down and step away from screens.' },
  reset: { label: 'Emotional Reset', hint: 'Let a heavy feeling settle before moving on.' },
  reflection: { label: 'Personal Reflection', hint: 'Look back gently on your day or week.' },
  custom: { label: 'Custom Session', hint: 'Name your own kind of time alone.' },
}

export const THOUGHT_INFO: Record<ThoughtCategory, string> = {
  worries: 'Worries',
  ideas: 'Ideas',
  responsibilities: 'Responsibilities',
  personal: 'Personal Matters',
  questions: 'Questions',
  remember: 'Things to Remember',
}

export const SOUND_INFO: Record<SoundId, { label: string; hint: string }> = {
  rain: { label: 'Gentle Rain', hint: 'Soft, steady rainfall' },
  forest: { label: 'Forest Ambience', hint: 'Leaves, light breeze, distant birds' },
  ocean: { label: 'Ocean Waves', hint: 'Slow waves on a shore' },
  night: { label: 'Nighttime Nature', hint: 'Crickets and a quiet night air' },
  fireplace: { label: 'Fireplace', hint: 'A low fire with soft crackles' },
  wind: { label: 'Wind', hint: 'Rising and falling gusts' },
  whitenoise: { label: 'Soft White Noise', hint: 'Smooth, even background noise' },
}

export const PATTERN_INFO: Record<BreathPattern, { label: string; desc: string }> = {
  even: { label: 'Even breathing', desc: 'In for 5, out for 5' },
  longexhale: { label: 'Longer out-breath', desc: 'In for 4, out for 6' },
  gentlepause: { label: 'Gentle pause', desc: 'In for 4, rest for 2, out for 6' },
}

export const PRESET_MINUTES = [5, 10, 15, 20, 30, 60]

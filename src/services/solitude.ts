// The running Solitude Session. Stored in localStorage as wall-clock timestamps,
// so it survives backgrounding, a locked screen, and the app being closed.
import { useSyncExternalStore } from 'react'
import { CATEGORY_INFO } from '../content/labels'
import { ACTIVE_SOLITUDE_KEY, readJSON, writeJSON } from '../storage/prefs'
import { SESSION_CATEGORIES, SOUND_IDS, type SessionCategory, type SolitudeSession, type SoundId } from '../types/models'
import { elapsedSec, endsAt, isValidTimer, pauseTimer, resumeTimer, startTimer, type TimerState } from '../utils/timer'
import * as player from './audio/player'
import { cancelSessionEnd, scheduleSessionEnd } from './notifications'
import { getPrefs, saveSolitude } from './store'

export interface ActiveSession {
  timer: TimerState
  category: SessionCategory
  label: string
  sound: SoundId | null
  breathingGuide: boolean
}

function load(): ActiveSession | null {
  const r = readJSON(ACTIVE_SOLITUDE_KEY) as ActiveSession | null
  if (!r || !isValidTimer(r.timer) || !SESSION_CATEGORIES.includes(r.category)) return null
  return { timer: r.timer, category: r.category, label: typeof r.label === 'string' ? r.label.slice(0, 40) : '', sound: SOUND_IDS.includes(r.sound as SoundId) ? r.sound : null, breathingGuide: r.breathingGuide === true }
}

let active: ActiveSession | null = typeof localStorage !== 'undefined' ? load() : null
const ls = new Set<() => void>()
function set(a: ActiveSession | null) {
  active = a
  writeJSON(ACTIVE_SOLITUDE_KEY, a)
  ls.forEach((l) => l())
}
export const getActive = () => active
export const useActiveSession = () =>
  useSyncExternalStore(
    (l) => {
      ls.add(l)
      return () => ls.delete(l)
    },
    () => active,
  )

export const sessionLabel = (s: Pick<ActiveSession, 'category' | 'label'>) => (s.category === 'custom' && s.label ? s.label : CATEGORY_INFO[s.category].label)

function notify(a: ActiveSession) {
  const at = endsAt(a.timer)
  if (at && getPrefs().sessionEndNotification) scheduleSessionEnd(at, sessionLabel(a))
  else cancelSessionEnd()
}

export function startSession(o: { minutes: number; category: SessionCategory; label: string; sound: SoundId | null; breathingGuide: boolean }) {
  const a: ActiveSession = { timer: startTimer(Math.round(o.minutes * 60)), category: o.category, label: o.label.trim().slice(0, 40), sound: o.sound, breathingGuide: o.breathingGuide }
  set(a)
  notify(a)
  if (o.sound) player.play(o.sound, { owner: 'session' })
}

export function pauseSession() {
  if (!active) return
  set({ ...active, timer: pauseTimer(active.timer) })
  cancelSessionEnd()
  if (active.sound && player.getPlayer().owner === 'session') player.stop(1.2)
}

export function resumeSession() {
  if (!active) return
  const a = { ...active, timer: resumeTimer(active.timer) }
  set(a)
  notify(a)
  if (a.sound) player.play(a.sound, { owner: 'session' })
}

/** Save the session to history and clear it. Returns the saved record. */
export async function finishSession(now = Date.now()): Promise<SolitudeSession | null> {
  const a = active
  if (!a) return null
  set(null)
  cancelSessionEnd()
  if (player.getPlayer().owner === 'session' && player.getPlayer().playing) player.stop(4)
  const actual = Math.round(elapsedSec(a.timer, now))
  const startedAt = new Date(a.timer.startedAt).toISOString()
  const endMs = Math.min(now, a.timer.startedAt + a.timer.pausedMs + (a.timer.pausedAt ? a.timer.pausedAt - a.timer.startedAt - a.timer.pausedMs : a.timer.plannedSec * 1000))
  return saveSolitude({
    category: a.category, label: a.label, plannedSec: a.timer.plannedSec, actualSec: actual,
    startedAt, endedAt: new Date(Math.max(endMs, a.timer.startedAt)).toISOString(), completed: actual >= a.timer.plannedSec,
    sound: a.sound, breathingGuide: a.breathingGuide, reflection: '', reflectionMood: null,
  })
}

/** End without saving. */
export function discardSession() {
  if (!active) return
  set(null)
  cancelSessionEnd()
  if (player.getPlayer().owner === 'session') player.stop(1.5)
}

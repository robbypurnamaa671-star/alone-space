// Wall-clock timer maths, shared by Solitude Sessions and Breathing Space.
// A running timer is stored as timestamps, never as a ticking counter, so it
// stays correct while the app is in the background or the screen is locked.

export interface TimerState {
  /** ms epoch when the timer was first started. */
  startedAt: number
  /** Planned length in seconds. */
  plannedSec: number
  /** ms epoch when paused, or null while running. */
  pausedAt: number | null
  /** Total ms spent paused before the current pause. */
  pausedMs: number
}

export function startTimer(plannedSec: number, now = Date.now()): TimerState {
  return { startedAt: now, plannedSec, pausedAt: null, pausedMs: 0 }
}

/** Seconds of active (unpaused) time, capped at the planned length. */
export function elapsedSec(t: TimerState, now = Date.now()): number {
  const end = t.pausedAt ?? now
  const ms = end - t.startedAt - t.pausedMs
  return Math.min(t.plannedSec, Math.max(0, ms / 1000))
}

export const remainingSec = (t: TimerState, now = Date.now()) => Math.max(0, t.plannedSec - elapsedSec(t, now))
export const isFinished = (t: TimerState, now = Date.now()) => remainingSec(t, now) <= 0
export const progress = (t: TimerState, now = Date.now()) => (t.plannedSec > 0 ? elapsedSec(t, now) / t.plannedSec : 1)

export function pauseTimer(t: TimerState, now = Date.now()): TimerState {
  return t.pausedAt === null ? { ...t, pausedAt: now } : t
}

export function resumeTimer(t: TimerState, now = Date.now()): TimerState {
  return t.pausedAt === null ? t : { ...t, pausedMs: t.pausedMs + (now - t.pausedAt), pausedAt: null }
}

/** ms epoch at which a running timer will reach zero (null while paused). */
export function endsAt(t: TimerState): number | null {
  return t.pausedAt === null ? t.startedAt + t.pausedMs + t.plannedSec * 1000 : null
}

export function isValidTimer(v: unknown): v is TimerState {
  const t = v as TimerState
  return (
    !!t && typeof t === 'object' && Number.isFinite(t.startedAt) && Number.isFinite(t.plannedSec) && t.plannedSec > 0 &&
    (t.pausedAt === null || Number.isFinite(t.pausedAt)) && Number.isFinite(t.pausedMs) && t.pausedMs >= 0
  )
}

// ---------- breathing ----------

export interface BreathStep {
  phase: 'in' | 'pause' | 'out'
  sec: number
}

export const BREATH_PATTERN_STEPS: Record<string, BreathStep[]> = {
  // Equal, unhurried breaths (about 6 per minute).
  even: [{ phase: 'in', sec: 5 }, { phase: 'out', sec: 5 }],
  // A slightly longer out-breath.
  longexhale: [{ phase: 'in', sec: 4 }, { phase: 'out', sec: 6 }],
  // A short, relaxed pause after breathing in. Never a forced hold.
  gentlepause: [{ phase: 'in', sec: 4 }, { phase: 'pause', sec: 2 }, { phase: 'out', sec: 6 }],
}

/** Where in the breathing cycle we are after `sec` seconds. */
export function breathAt(steps: BreathStep[], sec: number): { phase: BreathStep['phase']; stepProgress: number; stepLeft: number; cycle: number } {
  const cycleLen = steps.reduce((a, s) => a + s.sec, 0)
  const cycle = Math.floor(sec / cycleLen)
  let t = sec - cycle * cycleLen
  for (const s of steps) {
    if (t < s.sec) return { phase: s.phase, stepProgress: t / s.sec, stepLeft: s.sec - t, cycle }
    t -= s.sec
  }
  const last = steps[steps.length - 1]
  return { phase: last.phase, stepProgress: 1, stepLeft: 0, cycle }
}

/** Circle scale 0..1 for a breath position: grows on 'in', holds on 'pause', shrinks on 'out'. */
export function breathScale(phase: BreathStep['phase'], p: number): number {
  const ease = (x: number) => 0.5 - Math.cos(Math.PI * x) / 2
  if (phase === 'in') return ease(p)
  if (phase === 'pause') return 1
  return 1 - ease(p)
}

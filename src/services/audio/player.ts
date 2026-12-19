// Ambient sound player built on the Web Audio API. Loops are generated on the
// device (see generate.ts) and played gaplessly. Fades and the sleep timer are
// scheduled on the audio clock, so they still happen if JavaScript timers are
// slowed down while the app is in the background.
import { useSyncExternalStore } from 'react'
import type { SoundId } from '../../types/models'
import { renderLoop } from './generate'

export interface PlayerState {
  sound: SoundId | null
  playing: boolean
  loading: boolean
  /** ms epoch when the sleep timer ends, or null. */
  sleepEndsAt: number | null
  /** Who started the current sound. A session only stops sound it started. */
  owner: 'user' | 'session'
}

let state: PlayerState = { sound: null, playing: false, loading: false, sleepEndsAt: null, owner: 'user' }
const ls = new Set<() => void>()
const set = (p: Partial<PlayerState>) => {
  state = { ...state, ...p }
  ls.forEach((l) => l())
}
export const usePlayer = () =>
  useSyncExternalStore(
    (l) => {
      ls.add(l)
      return () => ls.delete(l)
    },
    () => state,
  )
export const getPlayer = () => state

let ctx: AudioContext | null = null
let master: GainNode | null = null
let volume = 0.6
let current: { src: AudioBufferSourceNode; gain: GainNode } | null = null
let sleepTimer: ReturnType<typeof setTimeout> | null = null
const buffers = new Map<SoundId, AudioBuffer>()

function audio(): AudioContext | null {
  if (ctx) return ctx
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AC) return null
  ctx = new AC()
  master = ctx.createGain()
  master.gain.value = volume
  master.connect(ctx.destination)
  return ctx
}

/** Call from a user gesture so the WebView allows sound. */
export function unlockAudio() {
  const c = audio()
  if (c && c.state === 'suspended') c.resume().catch(() => {})
}

async function bufferFor(id: SoundId): Promise<AudioBuffer> {
  const c = audio()!
  const cached = buffers.get(id)
  if (cached) return cached
  // Let the UI paint the loading state before the (short) synchronous render.
  await new Promise((r) => setTimeout(r, 16))
  const [l, r] = renderLoop(id, c.sampleRate)
  const buf = c.createBuffer(2, l.length, c.sampleRate)
  buf.copyToChannel(l as Float32Array<ArrayBuffer>, 0)
  buf.copyToChannel(r as Float32Array<ArrayBuffer>, 1)
  buffers.set(id, buf)
  return buf
}

function fadeOutCurrent(sec: number) {
  if (!current || !ctx) return
  const { src, gain } = current
  const t = ctx.currentTime
  gain.gain.cancelScheduledValues(t)
  gain.gain.setValueAtTime(gain.gain.value, t)
  gain.gain.linearRampToValueAtTime(0, t + sec)
  try {
    src.stop(t + sec + 0.05)
  } catch { /* already stopped */ }
  current = null
}

let playSeq = 0

export async function play(id: SoundId, opts: { owner?: PlayerState['owner']; fadeIn?: number } = {}) {
  const c = audio()
  if (!c) return false
  if (c.state === 'suspended') await c.resume().catch(() => {})
  const seq = ++playSeq
  set({ sound: id, loading: !buffers.has(id), owner: opts.owner ?? 'user' })
  const buf = await bufferFor(id)
  if (seq !== playSeq) return false
  fadeOutCurrent(1.2)
  const src = c.createBufferSource()
  src.buffer = buf
  src.loop = true
  const gain = c.createGain()
  gain.gain.setValueAtTime(0, c.currentTime)
  gain.gain.linearRampToValueAtTime(1, c.currentTime + (opts.fadeIn ?? 1.5))
  src.connect(gain).connect(master!)
  src.start()
  current = { src, gain }
  set({ playing: true, loading: false })
  if (state.sleepEndsAt) scheduleSleep(state.sleepEndsAt)
  return true
}

/** Stop with a gentle fade (seconds). */
export function stop(fade = 2.5) {
  playSeq++
  fadeOutCurrent(fade)
  clearSleep()
  set({ playing: false, loading: false, sleepEndsAt: null })
}

export function setVolume(v: number) {
  volume = Math.min(1, Math.max(0, v))
  if (master && ctx) master.gain.setTargetAtTime(volume, ctx.currentTime, 0.05)
}

function clearSleep() {
  if (sleepTimer) clearTimeout(sleepTimer)
  sleepTimer = null
}

function scheduleSleep(endsAt: number) {
  clearSleep()
  if (!current || !ctx) return
  const fade = 10
  const left = Math.max(0, (endsAt - Date.now()) / 1000)
  const { src, gain } = current
  const t = ctx.currentTime
  gain.gain.cancelScheduledValues(t)
  gain.gain.setValueAtTime(gain.gain.value, t)
  gain.gain.setValueAtTime(1, t + Math.max(0, left - fade))
  gain.gain.linearRampToValueAtTime(0, t + left)
  try {
    src.stop(t + left + 0.1)
  } catch { /* noop */ }
  sleepTimer = setTimeout(() => {
    current = null
    set({ playing: false, sleepEndsAt: null })
  }, left * 1000 + 200)
}

/** Sleep timer in minutes; 0 cancels it. Sound fades out over the last 10 seconds. */
export function setSleepTimer(min: number) {
  if (!min) {
    clearSleep()
    set({ sleepEndsAt: null })
    if (current && ctx) {
      // Restart the loop cleanly without the scheduled stop.
      const id = state.sound
      if (id) play(id, { owner: state.owner, fadeIn: 0.3 })
    }
    return
  }
  const endsAt = Date.now() + min * 60000
  set({ sleepEndsAt: endsAt })
  scheduleSleep(endsAt)
}

/** Pause or resume all audio output (used when background playback is off). */
export function suspendOutput(suspend: boolean) {
  if (!ctx) return
  ;(suspend ? ctx.suspend() : ctx.resume()).catch(() => {})
}

/** Re-sync the UI with the audio clock after the app returns to the foreground. */
export function resync() {
  if (state.sleepEndsAt && Date.now() >= state.sleepEndsAt) {
    current = null
    clearSleep()
    set({ playing: false, sleepEndsAt: null })
  }
}

// ---------- short cues ----------

function tone(freqs: number[], dur: number, peak: number, attack = 0.02) {
  const c = audio()
  if (!c || !master) return
  if (c.state === 'suspended') c.resume().catch(() => {})
  const t = c.currentTime + 0.02
  const out = c.createGain()
  out.gain.value = 1
  out.connect(c.destination)
  freqs.forEach((f, i) => {
    const o = c.createOscillator()
    const g = c.createGain()
    o.type = 'sine'
    o.frequency.value = f
    const p = peak / (i + 1)
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(p, t + attack)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur * (1 - i * 0.15))
    o.connect(g).connect(out)
    o.start(t)
    o.stop(t + dur + 0.05)
  })
}

/** Soft bell for the end of a session. */
export const chime = () => tone([528, 1056 * 1.002, 1584 * 0.998, 2112], 4.5, 0.18, 0.01)

/** Breathing cue: a rising soft tone for "breathe in", a lower one for "breathe out". */
export function breathCue(phase: 'in' | 'pause' | 'out') {
  if (phase === 'pause') return
  tone(phase === 'in' ? [392, 784] : [294, 588], 1.6, 0.07, 0.25)
}

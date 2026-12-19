// Procedural ambient sound generation. Every soundscape is synthesised on the
// device from seeded noise and simple filters, so the app ships no recorded
// audio and needs no audio licence. Output: a stereo loop that repeats seamlessly.
import type { SoundId } from '../../types/models'

export const LOOP_SEC = 24
const XFADE_SEC = 2

export function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

type Rand = () => number

class Pink {
  b = [0, 0, 0, 0, 0, 0, 0]
  next(w: number) {
    const b = this.b
    b[0] = 0.99886 * b[0] + w * 0.0555179
    b[1] = 0.99332 * b[1] + w * 0.0750759
    b[2] = 0.969 * b[2] + w * 0.153852
    b[3] = 0.8665 * b[3] + w * 0.3104856
    b[4] = 0.55 * b[4] + w * 0.5329522
    b[5] = -0.7616 * b[5] - w * 0.016898
    const out = b[0] + b[1] + b[2] + b[3] + b[4] + b[5] + b[6] + w * 0.5362
    b[6] = w * 0.115926
    return out * 0.11
  }
}

class Brown {
  last = 0
  next(w: number) {
    this.last = (this.last + 0.02 * w) / 1.02
    return this.last * 3.5
  }
}

/** One-pole low-pass. */
class LP {
  y = 0
  a: number
  constructor(fc: number, sr: number) {
    this.a = 1 - Math.exp((-2 * Math.PI * fc) / sr)
  }
  set(fc: number, sr: number) {
    this.a = 1 - Math.exp((-2 * Math.PI * fc) / sr)
  }
  next(x: number) {
    this.y += this.a * (x - this.y)
    return this.y
  }
}

/** RBJ band-pass biquad (constant 0 dB peak gain). */
class BP {
  b0 = 0; b2 = 0; a1 = 0; a2 = 0
  x1 = 0; x2 = 0; y1 = 0; y2 = 0
  set(fc: number, q: number, sr: number) {
    const w = (2 * Math.PI * fc) / sr
    const al = Math.sin(w) / (2 * q)
    const a0 = 1 + al
    this.b0 = al / a0
    this.b2 = -al / a0
    this.a1 = (-2 * Math.cos(w)) / a0
    this.a2 = (1 - al) / a0
  }
  next(x: number) {
    const y = this.b0 * x + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2
    this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y
    return y
  }
}

/** Smooth random curve in [0, 1] with a new target every `step` seconds. */
function smoothRandom(rand: Rand, totalSec: number, step: number) {
  const pts = Array.from({ length: Math.ceil(totalSec / step) + 2 }, rand)
  return (t: number) => {
    const i = Math.floor(t / step)
    const f = t / step - i
    const k = (1 - Math.cos(Math.PI * f)) / 2
    return pts[i] * (1 - k) + pts[i + 1] * k
  }
}

/** Poisson event times over [0, total). */
function events(rand: Rand, total: number, perSec: number): number[] {
  const out: number[] = []
  for (let t = -Math.log(1 - rand()) / perSec; t < total; t += -Math.log(1 - rand()) / perSec) out.push(t)
  return out
}

type Gen = (L: Float32Array, R: Float32Array, sr: number, rand: Rand) => void

const white = (rand: Rand) => rand() * 2 - 1
const pan = (p: number) => [Math.cos((p * Math.PI) / 2), Math.sin((p * Math.PI) / 2)] as const

/** Add a short decaying noise burst (a drop or a crackle). */
function burst(L: Float32Array, R: Float32Array, sr: number, rand: Rand, at: number, amp: number, tau: number, p: number, bright = true) {
  const start = Math.floor(at * sr)
  const len = Math.min(L.length - start, Math.floor(tau * 6 * sr))
  const [gl, gr] = pan(p)
  let prev = 0
  for (let i = 0; i < len; i++) {
    const w = white(rand)
    const x = bright ? w - prev : (w + prev) / 2
    prev = w
    const v = x * amp * Math.exp(-i / (tau * sr))
    L[start + i] += v * gl
    R[start + i] += v * gr
  }
}

const rain: Gen = (L, R, sr, rand) => {
  const n = L.length
  const total = n / sr
  for (const [ch, ph] of [[L, 0], [R, 1]] as const) {
    const pink = new Pink()
    const hp = new LP(350, sr)
    const lp = new LP(5200, sr)
    const sway = smoothRandom(rand, total, 3 + ph)
    for (let i = 0; i < n; i++) {
      const x = pink.next(white(rand))
      const h = x - hp.next(x)
      ch[i] = lp.next(h) * (0.55 + 0.15 * sway(i / sr))
    }
  }
  for (const t of events(rand, total, 70)) burst(L, R, sr, rand, t, 0.05 + 0.3 * rand() ** 3, 0.0015 + 0.006 * rand(), rand())
  // A few closer drops on leaves and surfaces.
  for (const t of events(rand, total, 4)) {
    const f = 1800 + rand() * 2200
    const a = 0.03 + 0.04 * rand()
    const [gl, gr] = pan(rand())
    const s = Math.floor(t * sr)
    const len = Math.min(n - s, Math.floor(0.05 * sr))
    for (let i = 0; i < len; i++) {
      const v = Math.sin((2 * Math.PI * f * i) / sr) * a * Math.exp(-i / (0.008 * sr))
      L[s + i] += v * gl
      R[s + i] += v * gr
    }
  }
}

const forest: Gen = (L, R, sr, rand) => {
  const n = L.length
  const total = n / sr
  const gust = smoothRandom(rand, total, 2.5)
  for (const ch of [L, R]) {
    const brown = new Brown()
    const pink = new Pink()
    const lp = new LP(420, sr)
    const bp = new BP()
    bp.set(2400, 0.6, sr)
    for (let i = 0; i < n; i++) {
      const g = gust(i / sr)
      ch[i] = lp.next(brown.next(white(rand))) * 0.45 + bp.next(pink.next(white(rand))) * (0.08 + 0.35 * g * g)
    }
  }
  // Distant birdsong: short phrases of chirps.
  for (let t = 1 + rand() * 2; t < total - 2; t += 2.5 + rand() * 4.5) {
    const f0 = 2600 + rand() * 1800
    const chirps = 2 + Math.floor(rand() * 5)
    const amp = 0.04 + rand() * 0.06
    const sweep = (rand() - 0.5) * 0.6
    const dur = 0.06 + rand() * 0.09
    const gap = 0.05 + rand() * 0.08
    const [gl, gr] = pan(0.15 + rand() * 0.7)
    for (let c = 0; c < chirps; c++) {
      const s = Math.floor((t + c * (dur + gap)) * sr)
      const len = Math.floor(dur * sr)
      let phase = 0
      for (let i = 0; i < len && s + i < n; i++) {
        const k = i / len
        const f = f0 * (1 + sweep * k) * (1 + 0.04 * Math.sin(2 * Math.PI * 30 * (i / sr)))
        phase += (2 * Math.PI * f) / sr
        const v = Math.sin(phase) * amp * Math.sin(Math.PI * k) ** 2
        L[s + i] += v * gl
        R[s + i] += v * gr
      }
    }
  }
}

const ocean: Gen = (L, R, sr, rand) => {
  const n = L.length
  const total = n / sr
  // Wave envelope: slow rise, soft crash, long wash.
  const env = new Float32Array(n)
  for (let t = -4; t < total; t += 6 + rand() * 5) {
    const size = 0.6 + rand() * 0.4
    const rise = 2.2 + rand()
    const s = Math.floor(t * sr)
    for (let i = Math.max(0, -s); s + i < n && i < 12 * sr; i++) {
      const u = i / sr
      const v = u < rise ? Math.sin(((u / rise) * Math.PI) / 2) ** 2 : Math.exp(-(u - rise) / 2.4)
      env[s + i] = Math.max(env[s + i], v * size)
    }
  }
  for (const [ch, delay] of [[L, 0], [R, Math.floor(0.12 * sr)]] as const) {
    const brown = new Brown()
    const pink = new Pink()
    const lp = new LP(400, sr)
    for (let i = 0; i < n; i++) {
      const e = env[Math.max(0, i - delay)]
      if ((i & 31) === 0) lp.set(250 + 2600 * e * e, sr)
      ch[i] = brown.next(white(rand)) * (0.18 + 0.25 * e) + lp.next(pink.next(white(rand))) * (0.15 + 0.9 * e)
    }
  }
}

const night: Gen = (L, R, sr, rand) => {
  const n = L.length
  const total = n / sr
  for (const ch of [L, R]) {
    const brown = new Brown()
    const lp = new LP(300, sr)
    for (let i = 0; i < n; i++) ch[i] = lp.next(brown.next(white(rand))) * 0.3
  }
  // Crickets: trains of short pulses on a high carrier.
  const crickets = 3
  for (let c = 0; c < crickets; c++) {
    const f = 4300 + rand() * 900
    const period = 0.55 + rand() * 0.4
    const pulses = 3 + Math.floor(rand() * 2)
    const amp = 0.025 + rand() * 0.03
    const [gl, gr] = pan(0.1 + rand() * 0.8)
    const sway = smoothRandom(rand, total, 4)
    for (let t = rand() * period; t < total; t += period * (0.92 + rand() * 0.16)) {
      if (rand() < 0.12) continue
      for (let p = 0; p < pulses; p++) {
        const s = Math.floor((t + p * 0.028) * sr)
        const len = Math.floor(0.018 * sr)
        const a = amp * (0.6 + 0.4 * sway(t))
        for (let i = 0; i < len && s + i < n; i++) {
          const v = Math.sin((2 * Math.PI * f * (s + i)) / sr) * a * Math.sin((Math.PI * i) / len)
          L[s + i] += v * gl
          R[s + i] += v * gr
        }
      }
    }
  }
}

const fireplace: Gen = (L, R, sr, rand) => {
  const n = L.length
  const total = n / sr
  const flicker = smoothRandom(rand, total, 0.6)
  for (const ch of [L, R]) {
    const brown = new Brown()
    const pink = new Pink()
    const lp = new LP(180, sr)
    const hp = new LP(1800, sr)
    for (let i = 0; i < n; i++) {
      const p = pink.next(white(rand))
      ch[i] = lp.next(brown.next(white(rand))) * (0.6 + 0.35 * flicker(i / sr)) + (p - hp.next(p)) * 0.05
    }
  }
  for (const t of events(rand, total, 5)) {
    const clicks = 1 + Math.floor(rand() * 5)
    const p = 0.3 + rand() * 0.4
    for (let k = 0; k < clicks; k++) burst(L, R, sr, rand, t + rand() * 0.04, 0.08 + 0.5 * rand() ** 2, 0.0006 + rand() * 0.0008, p)
  }
  for (const t of events(rand, total, 0.35)) burst(L, R, sr, rand, t, 0.35 + rand() * 0.3, 0.004, 0.3 + rand() * 0.4, false)
}

const wind: Gen = (L, R, sr, rand) => {
  const n = L.length
  const total = n / sr
  const gust = smoothRandom(rand, total, 3.2)
  for (const [ch, off] of [[L, 0], [R, 0.4]] as const) {
    const brown = new Brown()
    const pink = new Pink()
    const bp = new BP()
    for (let i = 0; i < n; i++) {
      const g = gust(Math.max(0, i / sr - off))
      if ((i & 31) === 0) bp.set(220 + 750 * g, 1.4, sr)
      const x = brown.next(white(rand)) * 0.6 + pink.next(white(rand)) * 0.6
      ch[i] = bp.next(x) * (0.35 + 1.4 * g) + x * 0.06
    }
  }
}

const whitenoise: Gen = (L, R, sr, rand) => {
  for (const ch of [L, R]) {
    const a = new LP(6500, sr)
    const b = new LP(6500, sr)
    const pink = new Pink()
    for (let i = 0; i < ch.length; i++) {
      const w = white(rand)
      ch[i] = b.next(a.next(w)) * 0.5 + pink.next(w) * 0.5
    }
  }
}

const GENERATORS: Record<SoundId, Gen> = { rain, forest, ocean, night, fireplace, wind, whitenoise }
const SEEDS: Record<SoundId, number> = { rain: 11, forest: 23, ocean: 37, night: 41, fireplace: 53, wind: 67, whitenoise: 79 }

/** Render a seamless stereo loop of LOOP_SEC seconds, peak-normalised to 0.85. */
export function renderLoop(id: SoundId, sr: number, seconds = LOOP_SEC): [Float32Array, Float32Array] {
  const n = Math.floor(seconds * sr)
  const x = Math.floor(XFADE_SEC * sr)
  const L = new Float32Array(n + x)
  const R = new Float32Array(n + x)
  GENERATORS[id](L, R, sr, mulberry32(SEEDS[id]))
  const outL = L.slice(0, n)
  const outR = R.slice(0, n)
  // Equal-power crossfade of the tail into the head so the loop point is inaudible.
  for (let i = 0; i < x; i++) {
    const k = i / x
    const a = Math.sin((k * Math.PI) / 2)
    const b = Math.cos((k * Math.PI) / 2)
    outL[i] = L[i] * a + L[n + i] * b
    outR[i] = R[i] * a + R[n + i] * b
  }
  let peak = 0
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(outL[i]), Math.abs(outR[i]))
  const g = peak > 0 ? 0.85 / peak : 1
  for (let i = 0; i < n; i++) {
    outL[i] *= g
    outR[i] *= g
  }
  return [outL, outR]
}

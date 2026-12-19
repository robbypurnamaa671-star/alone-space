import { ChevronDown, Pause, Play, Square, Volume2, VolumeX } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { Ring } from '../../components/bits'
import { Button, Sheet } from '../../components/ui'
import { CATEGORY_INFO, SOUND_INFO } from '../../content/labels'
import { useNow } from '../../hooks/useNow'
import * as player from '../../services/audio/player'
import { discardSession, finishSession, pauseSession, resumeSession, sessionLabel, useActiveSession } from '../../services/solitude'
import { usePrefs } from '../../services/store'
import { fmtClock } from '../../utils/date'
import { BREATH_PATTERN_STEPS, breathAt, breathScale, elapsedSec, progress, remainingSec } from '../../utils/timer'

const PHASE_TEXT = { in: 'Breathe in', pause: 'Rest', out: 'Breathe out' }

export default function SolitudeRun() {
  const nav = useNavigate()
  const a = useActiveSession()
  const prefs = usePrefs()
  const p = player.usePlayer()
  const guide = !!a?.breathingGuide && !a.timer.pausedAt
  const now = useNow(guide ? 100 : 1000, !!a)
  const [ending, setEnding] = useState(false)

  // Keep the screen awake while a session runs in the foreground, where supported.
  useEffect(() => {
    if (!a || a.timer.pausedAt) return
    let lock: WakeLockSentinel | null = null
    navigator.wakeLock?.request('screen').then((l) => (lock = l)).catch(() => {})
    return () => {
      lock?.release().catch(() => {})
    }
  }, [a])

  if (!a) return <Navigate to="/" replace />
  const paused = a.timer.pausedAt !== null
  const left = remainingSec(a.timer, now)
  const steps = BREATH_PATTERN_STEPS.longexhale
  const b = breathAt(steps, elapsedSec(a.timer, now))
  const scale = prefs.reducedMotion ? 0.75 : 0.45 + 0.55 * breathScale(b.phase, b.stepProgress)

  const endNow = async () => {
    setEnding(false)
    const rec = await finishSession()
    if (rec) nav(`/solitude/done/${rec.id}`, { replace: true })
  }
  const discard = () => {
    setEnding(false)
    discardSession()
    nav('/', { replace: true })
  }
  const soundOn = a.sound && p.playing && p.sound === a.sound

  return (
    <div className="pt-safe pb-safe flex min-h-full flex-col">
      <div className="flex items-center justify-between px-2 pt-2">
        <button type="button" aria-label="Minimise. The session keeps running." onClick={() => nav('/', { replace: true })} className="flex h-12 w-12 items-center justify-center rounded-2xl text-muted">
          <ChevronDown size={26} />
        </button>
        <span className="text-sm text-muted">{sessionLabel(a)}</span>
        {a.sound ? (
          <button type="button" aria-label={soundOn ? 'Turn sound off' : 'Turn sound on'} onClick={() => (soundOn ? player.stop(1.5) : !paused && player.play(a.sound!, { owner: 'session' }))} className="flex h-12 w-12 items-center justify-center rounded-2xl text-muted">
            {soundOn ? <Volume2 size={22} /> : <VolumeX size={22} />}
          </button>
        ) : (
          <span className="w-12" />
        )}
      </div>

      <div className="flex flex-1 flex-col items-center justify-center px-6">
        <Ring p={progress(a.timer, now)} size={290} stroke={8} label={`${fmtClock(left)} remaining`}>
          {a.breathingGuide && (
            <div
              aria-hidden
              className="absolute rounded-full bg-lav/20"
              style={{ width: '72%', height: '72%', transform: `scale(${paused ? 0.6 : scale})`, transition: prefs.reducedMotion ? 'none' : 'transform 0.1s linear' }}
            />
          )}
          <span className="relative text-5xl font-light tabular-nums tracking-tight" aria-live="off">{fmtClock(left)}</span>
          <span className="relative mt-2 text-sm text-muted" aria-live="polite">
            {paused ? 'Paused' : a.breathingGuide ? PHASE_TEXT[b.phase] : 'remaining'}
          </span>
        </Ring>
        <p className="serif mt-8 max-w-xs text-center text-lg text-muted">{CATEGORY_INFO[a.category].hint}</p>
        {a.sound && <p className="mt-2 text-xs text-muted">{SOUND_INFO[a.sound].label}{p.loading ? ' · preparing…' : ''}</p>}
      </div>

      <div className="flex items-center justify-center gap-5 px-6 pb-10">
        <button type="button" onClick={() => setEnding(true)} aria-label="End session" className="flex h-16 w-16 items-center justify-center rounded-full border border-line bg-surface text-muted">
          <Square size={22} />
        </button>
        <button
          type="button"
          onClick={() => (paused ? resumeSession() : pauseSession())}
          aria-label={paused ? 'Resume' : 'Pause'}
          className="flex h-20 w-20 items-center justify-center rounded-full bg-accent text-accent-ink shadow-lg active:scale-95"
        >
          {paused ? <Play size={30} /> : <Pause size={30} />}
        </button>
        <span className="w-16" />
      </div>

      <Sheet open={ending} onClose={() => setEnding(false)} title="End this session?">
        <p className="mb-4 text-sm text-muted">You have {fmtClock(left)} left. Ending early is completely fine.</p>
        <div className="flex flex-col gap-2">
          <Button variant="primary" onClick={endNow}>End and save</Button>
          <Button onClick={() => setEnding(false)}>Keep going</Button>
          <Button variant="ghost" className="text-danger" onClick={discard}>Discard without saving</Button>
        </div>
      </Sheet>
    </div>
  )
}

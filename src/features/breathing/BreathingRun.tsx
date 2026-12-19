import { Check, Pause, Play, Square } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '../../components/ui'
import { PATTERN_INFO } from '../../content/labels'
import { useNow } from '../../hooks/useNow'
import { breathCue } from '../../services/audio/player'
import { getPrefs, saveBreathing, usePrefs } from '../../services/store'
import { fmtClock, fmtMinutes } from '../../utils/date'
import { BREATH_PATTERN_STEPS, breathAt, breathScale, elapsedSec, isFinished, pauseTimer, remainingSec, resumeTimer, startTimer, type TimerState } from '../../utils/timer'

let pendingLeave: ReturnType<typeof setTimeout> | undefined
const TEXT = { in: 'Breathe in', pause: 'Rest gently', out: 'Breathe out' }

export default function BreathingRun() {
  const nav = useNavigate()
  const prefs = usePrefs()
  const [timer, setTimer] = useState<TimerState>(() => startTimer(getPrefs().breathingMinutes * 60))
  const [done, setDone] = useState<null | { sec: number; completed: boolean }>(null)
  const saved = useRef(false)
  const paused = timer.pausedAt !== null
  const now = useNow(100, !done && !paused)
  const steps = BREATH_PATTERN_STEPS[prefs.breathingPattern]
  const el = elapsedSec(timer, now)
  const b = breathAt(steps, el)
  const lastPhase = useRef('')

  const finish = (t: TimerState, completed: boolean) => {
    if (saved.current) return
    saved.current = true
    const sec = Math.round(elapsedSec(t))
    setDone({ sec, completed })
    if (sec >= 10) saveBreathing({ pattern: getPrefs().breathingPattern, plannedSec: t.plannedSec, actualSec: sec, startedAt: new Date(t.startedAt).toISOString(), completed })
  }

  useEffect(() => {
    if (done || paused) return
    if (isFinished(timer, now)) finish(timer, true)
    const key = `${b.cycle}:${b.phase}`
    if (key !== lastPhase.current) {
      if (lastPhase.current && prefs.breathingSoundCues && document.visibilityState === 'visible') breathCue(b.phase)
      lastPhase.current = key
    }
  })

  // Leaving the screen part-way still records the time spent. The save is deferred
  // so a development-mode remount does not count as leaving.
  const timerRef = useRef(timer)
  timerRef.current = timer
  useEffect(() => {
    clearTimeout(pendingLeave)
    return () => {
      pendingLeave = setTimeout(() => finish(timerRef.current, false), 50)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  if (done)
    return (
      <div className="pt-safe pb-safe anim-page mx-auto flex min-h-full max-w-md flex-col items-center justify-center px-6 text-center">
        <span className="flex h-20 w-20 items-center justify-center rounded-full bg-sage-soft text-sage"><Check size={36} strokeWidth={1.6} /></span>
        <h1 className="serif mt-6 text-3xl">{done.completed ? 'Well done' : 'Breathing ended'}</h1>
        <p className="mt-2 text-muted">{done.sec >= 10 ? `${fmtMinutes(done.sec / 60)} of slow breathing.` : 'That was short, so it was not saved.'} Notice how you feel now.</p>
        <div className="mt-10 flex w-full flex-col gap-2">
          <Button variant="primary" size="lg" onClick={() => nav('/', { replace: true })}>Return to my space</Button>
          <Button size="lg" onClick={() => nav('/breathing', { replace: true })}>Breathe again</Button>
        </div>
      </div>
    )

  const scale = prefs.reducedMotion ? 0.8 : 0.4 + 0.6 * breathScale(b.phase, b.stepProgress)
  return (
    <div className="pt-safe pb-safe flex min-h-full flex-col">
      <p className="pt-6 text-center text-sm text-muted">{PATTERN_INFO[prefs.breathingPattern].label} · {fmtClock(remainingSec(timer, now))} left</p>
      <div className="flex flex-1 flex-col items-center justify-center">
        <div className="relative flex items-center justify-center" style={{ width: 'min(78vw, 320px)', height: 'min(78vw, 320px)' }}>
          <div className="absolute inset-0 rounded-full border border-line" aria-hidden />
          <div
            aria-hidden
            className="absolute inset-0 rounded-full"
            style={{ background: 'radial-gradient(circle at 40% 35%, var(--c-lav-soft), var(--c-lav))', opacity: 0.55, transform: `scale(${paused ? 0.5 : scale})`, transition: prefs.reducedMotion ? 'none' : 'transform 0.1s linear' }}
          />
          <div className="relative text-center">
            <p className="serif text-3xl" aria-live="polite">{paused ? 'Paused' : TEXT[b.phase]}</p>
            {!paused && <p className="mt-1 text-lg tabular-nums text-muted">{Math.ceil(b.stepLeft)}</p>}
          </div>
        </div>
      </div>
      <div className="flex items-center justify-center gap-5 pb-12">
        <button type="button" aria-label="Stop" onClick={() => finish(timer, false)} className="flex h-16 w-16 items-center justify-center rounded-full border border-line bg-surface text-muted">
          <Square size={22} />
        </button>
        <button type="button" aria-label={paused ? 'Resume' : 'Pause'} onClick={() => setTimer(paused ? resumeTimer(timer) : pauseTimer(timer))} className="flex h-20 w-20 items-center justify-center rounded-full bg-accent text-accent-ink shadow-lg active:scale-95">
          {paused ? <Play size={30} /> : <Pause size={30} />}
        </button>
        <span className="w-16" />
      </div>
    </div>
  )
}

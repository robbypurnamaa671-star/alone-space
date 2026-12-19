import { ArrowRight, AudioLines, Car, Feather, PenLine, SlidersHorizontal, Sparkles, Sprout, Timer, Wind } from 'lucide-react'
import { useNavigate } from 'react-router'
import { MoodSymbol } from '../../components/bits'
import { Logo } from '../../components/Logo'
import { Card, Section } from '../../components/ui'
import { CATEGORY_INFO, MOOD_INFO } from '../../content/labels'
import { quoteForDay } from '../../content/quotes'
import { unlockAudio } from '../../services/audio/player'
import { sessionLabel, startSession, useActiveSession } from '../../services/solitude'
import { focusIntention, getSoundPrefs, useData, usePrefs } from '../../services/store'
import { MOODS } from '../../types/models'
import { dayOf, fmtLong, fmtMinutes, fmtTime, todayISO } from '../../utils/date'
import { greeting } from '../../utils/greeting'
import { todaySummary } from '../../utils/insights'
import { remainingSec } from '../../utils/timer'

const TOOLS = [
  { to: '/solitude', label: 'Solitude Sessions', sub: 'Time with yourself', icon: Timer },
  { to: '/breathing', label: 'Breathing Space', sub: 'Slow, easy breaths', icon: Wind },
  { to: '/sounds', label: 'Ambient Sounds', sub: 'Rain, waves, fire', icon: AudioLines },
  { to: '/thoughts', label: 'Thought Parking Lot', sub: 'Set thoughts aside', icon: Car },
  { to: '/mood', label: 'Mood Check-In', sub: 'How you feel', icon: Feather },
  { to: '/intentions', label: 'Personal Intentions', sub: 'Gentle aims', icon: Sprout },
]

export default function SpaceScreen() {
  const nav = useNavigate()
  const data = useData()
  const prefs = usePrefs()
  const active = useActiveSession()
  const g = greeting()
  const today = todayISO()
  const quote = quoteForDay(today)
  const sum = todaySummary(data, today)
  const focus = focusIntention(data, prefs)
  const lastMood = [...data.moods].filter((m) => dayOf(m.createdAt) === today).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]

  const enter = () => {
    if (active) return nav('/solitude/run')
    unlockAudio()
    startSession({ minutes: prefs.defaultDuration, category: prefs.defaultCategory, label: '', sound: getSoundPrefs().defaultSound, breathingGuide: prefs.breathingGuideDefault })
    nav('/solitude/run')
  }

  const parts = [
    sum.solitudeMin >= 1 && `${fmtMinutes(sum.solitudeMin)} of solitude`,
    sum.breathingMin >= 1 && `${fmtMinutes(sum.breathingMin)} of breathing`,
    sum.journal > 0 && `${sum.journal} journal ${sum.journal === 1 ? 'entry' : 'entries'}`,
    sum.checkIns > 0 && `${sum.checkIns} check-${sum.checkIns === 1 ? 'in' : 'ins'}`,
    sum.intentionsDone > 0 && `${sum.intentionsDone} intention${sum.intentionsDone === 1 ? '' : 's'} kept`,
  ].filter(Boolean) as string[]

  return (
    <div className="pt-safe anim-page mx-auto max-w-3xl px-5 pb-36">
      <header className="flex items-center justify-between pt-5">
        <div className="flex items-center gap-2.5">
          <Logo size={34} />
          <span className="text-sm font-medium tracking-wide text-muted">Alone Space</span>
        </div>
        <span className="text-xs text-muted">{fmtLong()}</span>
      </header>

      <section className="mt-7">
        <h1 className="serif text-[2.1rem] leading-tight">{g.title}</h1>
        <p className="serif text-[1.35rem] leading-snug text-muted">{g.line}</p>
      </section>

      {focus && (
        <button type="button" onClick={() => nav('/intentions')} className="mt-4 flex w-full items-center gap-2 text-left text-sm text-muted">
          <Sprout size={16} className="shrink-0 text-sage" aria-hidden />
          <span className="min-w-0 flex-1">
            Today's intention: <span className="text-ink">{focus.title}</span>
            {focus.completions.includes(today) && <span className="text-sage"> · done</span>}
          </span>
        </button>
      )}

      <button
        type="button"
        onClick={enter}
        className="hero card-shadow mt-6 flex w-full items-center gap-4 rounded-[28px] px-6 py-6 text-left transition active:scale-[0.99]"
      >
        <span className="min-w-0 flex-1">
          <span className="serif block text-[1.75rem] leading-tight">{active ? 'Return to your space' : 'Enter My Space'}</span>
          <span className="mt-1 block text-sm opacity-80">
            {active ? `${sessionLabel(active)} · ${Math.ceil(remainingSec(active.timer) / 60)} min left${active.timer.pausedAt ? ' · paused' : ''}` : `${prefs.defaultDuration} min of ${CATEGORY_INFO[prefs.defaultCategory].label.toLowerCase()}`}
          </span>
        </span>
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-white/15">
          <ArrowRight size={24} />
        </span>
      </button>
      {!active && (
        <button type="button" onClick={() => nav('/solitude')} className="mt-2 flex min-h-11 items-center gap-1.5 px-1 text-sm text-muted">
          <SlidersHorizontal size={15} /> Choose a different session
        </button>
      )}

      <Section title="How are you, right now?" className="mt-6">
        {lastMood ? (
          <Card className="flex items-center gap-3">
            <MoodSymbol mood={lastMood.mood} />
            <div className="min-w-0 flex-1">
              <p className="font-medium">{MOOD_INFO[lastMood.mood].label}</p>
              <p className="text-xs text-muted">Checked in at {fmtTime(lastMood.createdAt)}</p>
            </div>
            <button type="button" onClick={() => nav('/mood/new')} className="min-h-11 rounded-xl px-3 text-sm font-medium text-accent">
              Check in again
            </button>
          </Card>
        ) : (
          <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 pb-1" role="list" aria-label="Quick mood check-in">
            {MOODS.map((m) => (
              <button
                key={m}
                type="button"
                role="listitem"
                onClick={() => nav(`/mood/new?mood=${m}`)}
                className="flex min-h-20 w-20 shrink-0 flex-col items-center justify-center gap-1.5 rounded-2xl border border-line bg-surface text-xs text-muted active:scale-95"
              >
                <MoodSymbol mood={m} />
                {MOOD_INFO[m].label}
              </button>
            ))}
          </div>
        )}
      </Section>

      <Card onClick={() => nav('/journal/new')} className="mb-6 flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-lav-soft text-lav">
          <PenLine size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-medium">Write a thought</span>
          <span className="block text-xs text-muted">Open your private journal</span>
        </span>
        <ArrowRight size={18} className="text-muted" />
      </Card>

      <figure className="mb-7 px-1">
        <blockquote className="serif text-xl leading-relaxed">“{quote.text}”</blockquote>
        {quote.by && <figcaption className="mt-2 text-xs text-muted">{quote.by}</figcaption>}
      </figure>

      <Section title="Today">
        <p className="px-1 text-sm text-muted">{parts.length ? parts.join(' · ') : 'Nothing recorded yet today. That is perfectly fine.'}</p>
      </Section>

      <Section title="Your space">
        <div className="grid grid-cols-2 gap-3">
          {TOOLS.map(({ to, label, sub, icon: Icon }) => (
            <Card key={to} onClick={() => nav(to)} className="flex min-h-28 flex-col justify-between gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-surface-2 text-accent">
                <Icon size={20} strokeWidth={1.8} />
              </span>
              <span>
                <span className="block text-[0.9375rem] font-medium leading-tight">{label}</span>
                <span className="mt-0.5 block text-xs text-muted">{sub}</span>
              </span>
            </Card>
          ))}
        </div>
      </Section>
      <p className="flex items-center justify-center gap-1.5 pt-2 text-center text-xs text-muted">
        <Sparkles size={12} aria-hidden /> Everything here stays on this device.
      </p>
    </div>
  )
}

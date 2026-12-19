import { Pause, Play, Volume2, X } from 'lucide-react'
import { useState, type KeyboardEvent, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { ENERGY_LABEL, MOOD_INFO, SOUND_INFO } from '../content/labels'
import * as player from '../services/audio/player'
import { MOODS, type Mood } from '../types/models'
import { cx } from '../utils/util'

export function MoodSymbol({ mood, size = 'md' }: { mood: Mood; size?: 'sm' | 'md' | 'lg' }) {
  return (
    <span
      aria-hidden
      className={cx('inline-flex shrink-0 items-center justify-center rounded-full font-serif text-[#24272d]', size === 'sm' && 'h-6 w-6 text-sm', size === 'md' && 'h-9 w-9 text-lg', size === 'lg' && 'h-12 w-12 text-2xl')}
      style={{ background: MOOD_INFO[mood].tone }}
    >
      {MOOD_INFO[mood].symbol}
    </span>
  )
}

/** Mood shown as symbol + word, never colour alone. */
export function MoodTag({ mood }: { mood: Mood }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-sm text-muted">
      <MoodSymbol mood={mood} size="sm" />
      {MOOD_INFO[mood].label}
    </span>
  )
}

export function MoodPicker({ value, onChange, allowNone, compact }: { value: Mood | null; onChange: (m: Mood | null) => void; allowNone?: boolean; compact?: boolean }) {
  return (
    <div role="radiogroup" aria-label="Mood" className={cx('grid gap-2', compact ? 'grid-cols-3' : 'grid-cols-3 sm:grid-cols-5')}>
      {MOODS.map((m) => {
        const on = value === m
        return (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(on && allowNone ? null : m)}
            className={cx('flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-2xl border px-1 py-2 text-xs transition active:scale-95', on ? 'border-accent bg-accent-soft font-semibold text-ink' : 'border-line bg-surface text-muted')}
          >
            <MoodSymbol mood={m} />
            <span className="max-w-full truncate">{MOOD_INFO[m].label}</span>
          </button>
        )
      })}
    </div>
  )
}

export function EnergyPicker({ value, onChange }: { value: number | null; onChange: (v: number | null) => void }) {
  return (
    <div>
      <div role="radiogroup" aria-label="Energy from 1 to 5" className="flex gap-2">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n}: ${ENERGY_LABEL[n]}`}
            onClick={() => onChange(value === n ? null : n)}
            className={cx('flex min-h-12 flex-1 flex-col items-center justify-center rounded-2xl border text-base font-semibold transition', value === n ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-surface text-ink')}
          >
            {n}
          </button>
        ))}
      </div>
      <p className="mt-1.5 text-xs text-muted">{value ? ENERGY_LABEL[value] : '1 is very low, 5 is high. Optional.'}</p>
    </div>
  )
}

export function TagInput({ tags, onChange, suggestions = [] }: { tags: string[]; onChange: (t: string[]) => void; suggestions?: string[] }) {
  const [text, setText] = useState('')
  const add = (raw: string) => {
    const t = raw.trim().replace(/^#/, '').toLowerCase().slice(0, 30)
    if (t && !tags.includes(t) && tags.length < 12) onChange([...tags, t])
    setText('')
  }
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault()
      add(text)
    } else if (e.key === 'Backspace' && !text && tags.length) onChange(tags.slice(0, -1))
  }
  const rest = suggestions.filter((s) => !tags.includes(s)).slice(0, 6)
  return (
    <div>
      <div className="flex min-h-12 flex-wrap items-center gap-1.5 rounded-2xl border border-line bg-surface px-2 py-1.5 focus-within:border-accent">
        {tags.map((t) => (
          <span key={t} className="inline-flex h-8 items-center gap-1 rounded-full bg-lav-soft pl-3 pr-1 text-sm">
            #{t}
            <button type="button" aria-label={`Remove tag ${t}`} onClick={() => onChange(tags.filter((x) => x !== t))} className="flex h-7 w-7 items-center justify-center rounded-full">
              <X size={14} />
            </button>
          </span>
        ))}
        <input
          value={text}
          onChange={(e) => (e.target.value.endsWith(',') ? add(e.target.value.slice(0, -1)) : setText(e.target.value))}
          onKeyDown={onKey}
          onBlur={() => text && add(text)}
          enterKeyHint="done"
          aria-label="Add a tag"
          placeholder={tags.length ? '' : 'Add a tag'}
          className="min-w-24 flex-1 bg-transparent px-1 text-base outline-none placeholder:text-muted/70"
        />
      </div>
      {rest.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {rest.map((s) => (
            <button key={s} type="button" onClick={() => add(s)} className="min-h-8 rounded-full border border-dashed border-line px-3 text-xs text-muted">
              + {s}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/** Circular progress ring. p is 0..1 elapsed. */
export function Ring({ p, size = 260, stroke = 10, children, label }: { p: number; size?: number; stroke?: number; children?: ReactNode; label?: string }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  return (
    <div className="relative mx-auto" style={{ width: size, height: size, maxWidth: '78vw', maxHeight: '78vw' }} role="img" aria-label={label}>
      <svg viewBox={`0 0 ${size} ${size}`} className="h-full w-full -rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--c-line)" strokeWidth={stroke} opacity={0.7} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke="url(#ringGrad)" strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(1, Math.max(0, p)))} style={{ transition: 'stroke-dashoffset 1s linear' }}
        />
        <defs>
          <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--c-lav)" />
            <stop offset="100%" stopColor="var(--c-accent)" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  )
}

/** Simple vertical bars with labels; values are shown as text too. */
export function Bars({ data, unit, height = 120 }: { data: { label: string; value: number; title: string }[]; unit: string; height?: number }) {
  const max = Math.max(1, ...data.map((d) => d.value))
  return (
    <div className="flex items-end gap-1.5" style={{ height: height + 36 }} role="list">
      {data.map((d, i) => (
        <div key={i} role="listitem" aria-label={`${d.title}: ${Math.round(d.value)} ${unit}`} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1">
          <span className="text-[0.625rem] text-muted">{d.value >= 1 ? Math.round(d.value) : ''}</span>
          <div className="w-full max-w-8 rounded-t-lg bg-lav/70" style={{ height: Math.max(d.value > 0 ? 4 : 2, (d.value / max) * height), opacity: d.value > 0 ? 1 : 0.25 }} />
          <span className="max-w-full truncate text-[0.625rem] text-muted">{d.label}</span>
        </div>
      ))}
    </div>
  )
}

/** Horizontal labelled bars (mood or influence counts). */
export function HBars({ rows }: { rows: { key: string; label: ReactNode; count: number; tone?: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.count))
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.key} className="flex items-center gap-3">
          <div className="w-36 shrink-0 text-sm">{r.label}</div>
          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-surface-2">
            <div className="bar-fill h-full rounded-full" style={{ width: `${(r.count / max) * 100}%`, background: r.tone ?? 'var(--c-lav)' }} />
          </div>
          <span className="w-6 text-right text-sm tabular-nums text-muted">{r.count}</span>
        </li>
      ))}
    </ul>
  )
}

/** Floating bar shown while an ambient sound plays. */
export function MiniPlayer() {
  const p = player.usePlayer()
  const nav = useNavigate()
  const { pathname } = useLocation()
  if (!p.sound || (!p.playing && !p.loading) || pathname === '/sounds' || pathname.startsWith('/solitude/run') || pathname === '/breathing/run') return null
  return (
    <div className="fixed inset-x-0 bottom-[calc(72px+var(--sab))] z-30 flex justify-center px-4">
      <div className="anim-pop flex w-full max-w-md items-center gap-2 rounded-2xl border border-line bg-surface/95 py-1.5 pl-4 pr-1.5 shadow-lg backdrop-blur">
        <Volume2 size={18} className="shrink-0 text-lav" aria-hidden />
        <button type="button" onClick={() => nav('/sounds')} className="min-h-10 min-w-0 flex-1 truncate text-left text-sm">
          {SOUND_INFO[p.sound].label}
          {p.loading && <span className="text-muted"> · preparing…</span>}
        </button>
        <button type="button" aria-label="Stop sound" onClick={() => player.stop()} className="flex h-11 w-11 items-center justify-center rounded-xl active:bg-surface-2">
          {p.playing ? <Pause size={20} /> : <Play size={20} />}
        </button>
      </div>
    </div>
  )
}

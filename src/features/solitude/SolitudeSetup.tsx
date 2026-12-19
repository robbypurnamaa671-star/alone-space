import { Play, Timer, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { MoodTag } from '../../components/bits'
import { Button, Card, Chip, confirmDialog, Empty, FieldError, Input, Label, Page, Section, Select, Sheet, Toggle } from '../../components/ui'
import { CATEGORY_INFO, PRESET_MINUTES, SOUND_INFO } from '../../content/labels'
import { unlockAudio } from '../../services/audio/player'
import { startSession, useActiveSession } from '../../services/solitude'
import { deleteSolitude, restoreSolitude, setPrefs, useData, usePrefs, useSoundPrefs } from '../../services/store'
import { toast } from '../../services/toast'
import { SESSION_CATEGORIES, SOUND_IDS, type SessionCategory, type SolitudeSession, type SoundId } from '../../types/models'
import { fmtMinutes, fmtWhen } from '../../utils/date'
import { cx } from '../../utils/util'

export const sessionTitle = (s: Pick<SolitudeSession, 'category' | 'label'>) => (s.category === 'custom' && s.label ? s.label : CATEGORY_INFO[s.category].label)

export function SessionSheet({ s, onClose }: { s: SolitudeSession | null; onClose: () => void }) {
  if (!s) return null
  const del = async () => {
    if (!(await confirmDialog({ title: 'Delete this session?', text: 'It will be removed from your history and insights.', confirm: 'Delete', danger: true }))) return
    onClose()
    await deleteSolitude(s.id)
    toast('Session deleted', 'ok', { label: 'Undo', run: () => restoreSolitude(s) })
  }
  return (
    <Sheet open onClose={onClose} title={sessionTitle(s)} footer={<Button variant="danger" icon={<Trash2 size={16} />} onClick={del}>Delete</Button>}>
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div><dt className="text-muted">When</dt><dd>{fmtWhen(s.startedAt)}</dd></div>
        <div><dt className="text-muted">Time spent</dt><dd>{fmtMinutes(s.actualSec / 60)} of {fmtMinutes(s.plannedSec / 60)}</dd></div>
        <div><dt className="text-muted">Sound</dt><dd>{s.sound ? SOUND_INFO[s.sound].label : 'Silence'}</dd></div>
        <div><dt className="text-muted">Finished</dt><dd>{s.completed ? 'Full session' : 'Ended early'}</dd></div>
      </dl>
      {(s.reflection || s.reflectionMood) && (
        <div className="mt-4 rounded-2xl bg-surface-2 p-4">
          <p className="mb-1 text-xs font-medium uppercase tracking-wider text-muted">Reflection</p>
          {s.reflectionMood && <MoodTag mood={s.reflectionMood} />}
          {s.reflection && <p className="journal-text mt-2 text-base">{s.reflection}</p>}
        </div>
      )}
    </Sheet>
  )
}

export default function SolitudeSetup() {
  const nav = useNavigate()
  const prefs = usePrefs()
  const sp = useSoundPrefs()
  const data = useData()
  const active = useActiveSession()
  const [category, setCategory] = useState<SessionCategory>(prefs.defaultCategory)
  const [label, setLabel] = useState('')
  const [minutes, setMinutes] = useState(prefs.defaultDuration)
  const [custom, setCustom] = useState(PRESET_MINUTES.includes(prefs.defaultDuration) ? '' : String(prefs.defaultDuration))
  const [sound, setSound] = useState<SoundId | 'none'>(sp.defaultSound ?? 'none')
  const [guide, setGuide] = useState(prefs.breathingGuideDefault)
  const [err, setErr] = useState('')
  const [open, setOpen] = useState<SolitudeSession | null>(null)
  const history = [...data.solitude].sort((a, b) => b.startedAt.localeCompare(a.startedAt)).slice(0, 30)

  const start = () => {
    const m = custom ? Number(custom) : minutes
    if (!Number.isInteger(m) || m < 1 || m > 180) return setErr('Choose between 1 and 180 minutes.')
    if (category === 'custom' && !label.trim()) return setErr('Give your custom session a name.')
    unlockAudio()
    startSession({ minutes: m, category, label, sound: sound === 'none' ? null : sound, breathingGuide: guide })
    setPrefs({ breathingGuideDefault: guide })
    nav('/solitude/run', { replace: true })
  }

  return (
    <Page title="Solitude Sessions" back>
      {active ? (
        <Card className="mb-6">
          <p className="font-medium">A session is already running.</p>
          <Button variant="primary" className="mt-3" onClick={() => nav('/solitude/run')}>Return to it</Button>
        </Card>
      ) : (
        <>
          <p className="serif mb-5 text-lg text-muted">Set aside uninterrupted time with yourself. The timer keeps going if you lock the screen.</p>
          <Section title="Kind of time">
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Session category">
              {SESSION_CATEGORIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={category === c}
                  onClick={() => setCategory(c)}
                  className={cx('min-h-16 rounded-2xl border px-3 py-2.5 text-left transition', category === c ? 'border-accent bg-accent-soft' : 'border-line bg-surface', c === 'custom' && 'col-span-2')}
                >
                  <span className="block text-sm font-medium">{CATEGORY_INFO[c].label}</span>
                  <span className="block text-xs text-muted">{CATEGORY_INFO[c].hint}</span>
                </button>
              ))}
            </div>
            {category === 'custom' && (
              <div className="mt-3">
                <Label label="Session name">
                  <Input value={label} maxLength={40} onChange={(e) => setLabel(e.target.value)} placeholder="For example: Evening walk without phone" />
                </Label>
              </div>
            )}
          </Section>
          <Section title="Duration">
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Duration">
              {PRESET_MINUTES.map((m) => (
                <Chip key={m} active={!custom && minutes === m} onClick={() => { setMinutes(m); setCustom(''); setErr('') }}>{m} min</Chip>
              ))}
            </div>
            <label className="mt-3 flex items-center gap-3 text-sm">
              <span className="text-muted">Custom</span>
              <Input inputMode="numeric" className="!w-24" value={custom} placeholder="min" aria-label="Custom duration in minutes" onChange={(e) => { setCustom(e.target.value.replace(/\D/g, '').slice(0, 3)); setErr('') }} />
              <span className="text-muted">minutes</span>
            </label>
          </Section>
          <Section title="Ambience">
            <Label label="Ambient sound">
              <Select value={sound} onChange={setSound} options={[{ value: 'none', label: 'Silence' }, ...SOUND_IDS.map((s) => ({ value: s, label: SOUND_INFO[s].label }))]} />
            </Label>
            <Card className="!py-1">
              <Toggle checked={guide} onChange={setGuide} label="Breathing guidance" hint="A slow, expanding circle inside the timer" />
            </Card>
          </Section>
          <FieldError msg={err} />
          <Button variant="primary" size="lg" className="mt-2 w-full" icon={<Play size={18} />} onClick={start}>Begin session</Button>
        </>
      )}

      <Section title="Session history" className="mt-8">
        {history.length === 0 ? (
          <Empty icon={<Timer size={28} />} title="No sessions yet" text="Your first quiet moment will appear here." />
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-3xl border border-line/70 bg-surface">
            {history.map((s) => (
              <li key={s.id}>
                <button type="button" onClick={() => setOpen(s)} className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left active:bg-surface-2">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[0.9375rem] font-medium">{sessionTitle(s)}</span>
                    <span className="block text-xs text-muted">{fmtWhen(s.startedAt)}{s.reflection ? ' · reflection' : ''}</span>
                  </span>
                  <span className="text-sm text-muted">{fmtMinutes(s.actualSec / 60)}{!s.completed && <span className="block text-right text-xs">ended early</span>}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Section>
      <SessionSheet s={open} onClose={() => setOpen(null)} />
    </Page>
  )
}

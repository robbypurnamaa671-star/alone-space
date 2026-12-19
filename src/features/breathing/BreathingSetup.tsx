import { Play, Trash2, Wind } from 'lucide-react'
import { useNavigate } from 'react-router'
import { Button, Card, Chip, confirmDialog, Empty, Page, Section, Toggle } from '../../components/ui'
import { PATTERN_INFO } from '../../content/labels'
import { unlockAudio } from '../../services/audio/player'
import { deleteBreathing, restoreBreathing, setPrefs, useData, usePrefs } from '../../services/store'
import { toast } from '../../services/toast'
import { BREATH_PATTERNS } from '../../types/models'
import { fmtMinutes, fmtWhen } from '../../utils/date'
import { cx } from '../../utils/util'

export default function BreathingSetup() {
  const nav = useNavigate()
  const prefs = usePrefs()
  const data = useData()
  const recent = [...data.breathing].sort((a, b) => b.startedAt.localeCompare(a.startedAt)).slice(0, 20)
  const del = async (id: string) => {
    const rec = data.breathing.find((b) => b.id === id)
    if (!rec || !(await confirmDialog({ title: 'Delete this breathing session?', confirm: 'Delete', danger: true }))) return
    await deleteBreathing(id)
    toast('Deleted', 'ok', { label: 'Undo', run: () => restoreBreathing(rec) })
  }
  return (
    <Page title="Breathing Space" back>
      <p className="serif mb-5 text-lg text-muted">Follow a slow circle. Breathe comfortably, never forcing or holding your breath.</p>
      <Section title="Pattern">
        <div className="space-y-2" role="radiogroup" aria-label="Breathing pattern">
          {BREATH_PATTERNS.map((p) => (
            <button
              key={p}
              type="button"
              role="radio"
              aria-checked={prefs.breathingPattern === p}
              onClick={() => setPrefs({ breathingPattern: p })}
              className={cx('flex min-h-14 w-full flex-col justify-center rounded-2xl border px-4 py-2.5 text-left', prefs.breathingPattern === p ? 'border-accent bg-accent-soft' : 'border-line bg-surface')}
            >
              <span className="text-[0.9375rem] font-medium">{PATTERN_INFO[p].label}</span>
              <span className="text-xs text-muted">{PATTERN_INFO[p].desc} seconds</span>
            </button>
          ))}
        </div>
      </Section>
      <Section title="Length">
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Length">
          {[1, 2, 3, 5, 10, 15].map((m) => (
            <Chip key={m} active={prefs.breathingMinutes === m} onClick={() => setPrefs({ breathingMinutes: m })}>{m} min</Chip>
          ))}
        </div>
      </Section>
      <Card className="mb-6 !py-1">
        <Toggle checked={prefs.breathingSoundCues} onChange={(v) => setPrefs({ breathingSoundCues: v })} label="Soft sound cues" hint="A gentle tone when it is time to breathe in or out" />
      </Card>
      <Button variant="primary" size="lg" className="w-full" icon={<Play size={18} />} onClick={() => { unlockAudio(); nav('/breathing/run') }}>Begin</Button>
      <p className="mt-3 text-center text-xs text-muted">If you feel light-headed or uncomfortable, stop and breathe normally.</p>

      <Section title="Recent" className="mt-8">
        {recent.length === 0 ? (
          <Empty icon={<Wind size={28} />} title="No breathing sessions yet" text="Even one minute of slow breathing is a good start." />
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-3xl border border-line/70 bg-surface">
            {recent.map((b) => (
              <li key={b.id} className="flex min-h-14 items-center gap-3 px-4 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block text-[0.9375rem]">{PATTERN_INFO[b.pattern].label}</span>
                  <span className="block text-xs text-muted">{fmtWhen(b.startedAt)} · {fmtMinutes(b.actualSec / 60)}{b.completed ? '' : ' · stopped early'}</span>
                </span>
                <button type="button" aria-label="Delete breathing session" onClick={() => del(b.id)} className="flex h-11 w-11 items-center justify-center rounded-xl text-muted">
                  <Trash2 size={18} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </Page>
  )
}

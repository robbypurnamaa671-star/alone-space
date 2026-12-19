import { CloudRain, Flame, Moon, Pause, Play, Trees, Waves, Wind, Radio, Volume1, Volume2 } from 'lucide-react'
import { useState } from 'react'
import { Card, Chip, Label, Notice, Page, Section, Select, Toggle } from '../../components/ui'
import { SOUND_INFO } from '../../content/labels'
import { useNow } from '../../hooks/useNow'
import * as player from '../../services/audio/player'
import { setSoundPrefs, useSoundPrefs } from '../../services/store'
import { SOUND_IDS, type SoundId } from '../../types/models'
import { fmtClock } from '../../utils/date'
import { cx } from '../../utils/util'

const ICONS: Record<SoundId, typeof Wind> = { rain: CloudRain, forest: Trees, ocean: Waves, night: Moon, fireplace: Flame, wind: Wind, whitenoise: Radio }
const SLEEP = [0, 15, 30, 45, 60, 90]

export default function SoundsScreen() {
  const p = player.usePlayer()
  const sp = useSoundPrefs()
  const now = useNow(1000, !!p.sleepEndsAt)
  const [sleepMin, setSleepMin] = useState(0)
  const toggle = (id: SoundId) => {
    if (p.sound === id && (p.playing || p.loading)) player.stop()
    else {
      player.play(id)
      setSoundPrefs({ lastSound: id })
    }
  }
  return (
    <Page title="Ambient Sounds" back>
      <p className="serif mb-5 text-lg text-muted">Soft background sound to make your space feel quieter. Everything plays offline.</p>
      <div className="grid grid-cols-2 gap-3">
        {SOUND_IDS.map((id) => {
          const Icon = ICONS[id]
          const on = p.sound === id && (p.playing || p.loading)
          return (
            <button
              key={id}
              type="button"
              onClick={() => toggle(id)}
              aria-pressed={on}
              aria-label={`${SOUND_INFO[id].label}. ${on ? 'Playing. Tap to stop.' : 'Tap to play.'}`}
              className={cx('card-shadow flex min-h-32 flex-col justify-between rounded-3xl border p-4 text-left transition active:scale-[0.98]', on ? 'hero border-transparent' : 'border-line/70 bg-surface')}
            >
              <span className="flex w-full items-center justify-between">
                <Icon size={24} strokeWidth={1.6} className={on ? '' : 'text-accent'} />
                <span className={cx('flex h-9 w-9 items-center justify-center rounded-full', on ? 'bg-white/20' : 'bg-surface-2')}>{on ? <Pause size={16} /> : <Play size={16} />}</span>
              </span>
              <span>
                <span className="block text-[0.9375rem] font-medium leading-tight">{SOUND_INFO[id].label}</span>
                <span className={cx('mt-0.5 block text-xs', on ? 'opacity-80' : 'text-muted')}>{on && p.loading ? 'Preparing…' : SOUND_INFO[id].hint}</span>
              </span>
            </button>
          )
        })}
      </div>

      <Section title="Volume" className="mt-6">
        <Card className="flex items-center gap-3 !py-2">
          <Volume1 size={18} className="text-muted" aria-hidden />
          <input
            type="range" min={0} max={100} value={Math.round(sp.volume * 100)} aria-label="Volume"
            onChange={(e) => { const v = Number(e.target.value) / 100; player.setVolume(v); setSoundPrefs({ volume: v }) }}
            className="flex-1"
          />
          <Volume2 size={18} className="text-muted" aria-hidden />
        </Card>
      </Section>

      <Section title="Sleep timer">
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Sleep timer">
          {SLEEP.map((m) => (
            <Chip key={m} active={m === 0 ? !p.sleepEndsAt : !!p.sleepEndsAt && sleepMin === m} onClick={() => { setSleepMin(m); player.setSleepTimer(m) }}>{m === 0 ? 'Off' : `${m} min`}</Chip>
          ))}
        </div>
        {p.sleepEndsAt && <p className="mt-2 text-sm text-muted" role="status">Fading out in {fmtClock((p.sleepEndsAt - now) / 1000)}</p>}
        {!p.playing && <p className="mt-2 text-xs text-muted">Start a sound first; the timer then fades it out gently.</p>}
      </Section>

      <Section title="Preferences">
        <Card className="!py-1">
          <Toggle checked={sp.backgroundPlayback} onChange={(v) => setSoundPrefs({ backgroundPlayback: v })} label="Keep playing in the background" hint="Continue while the screen is off or you use other apps, where Android allows it" />
        </Card>
        <div className="mt-3">
          <Label label="Default sound for Solitude Sessions">
          <Select value={sp.defaultSound ?? 'none'} onChange={(v) => setSoundPrefs({ defaultSound: v === 'none' ? null : (v as SoundId) })} options={[{ value: 'none', label: 'Silence' }, ...SOUND_IDS.map((s) => ({ value: s, label: SOUND_INFO[s].label }))]} />
          </Label>
        </div>
      </Section>
      <Notice tone="tip" className="mt-2">These soundscapes are generated on your device from natural noise patterns, so they need no downloads and no recorded audio.</Notice>
    </Page>
  )
}

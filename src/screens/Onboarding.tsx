import { ChevronRight, Lock, Monitor, Moon, Sun, Coffee } from 'lucide-react'
import { useState } from 'react'
import { Logo } from '../components/Logo'
import { Button, Chip } from '../components/ui'
import { PRESET_MINUTES } from '../content/labels'
import { useBackHandler } from '../services/back'
import { setPrefs, usePrefs } from '../services/store'
import type { ThemeChoice } from '../types/models'
import { cx } from '../utils/util'

export const THEME_OPTIONS: { value: ThemeChoice; label: string; icon: typeof Sun }[] = [
  { value: 'system', label: 'System', icon: Monitor },
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'sepia', label: 'Sepia', icon: Coffee },
]

export default function Onboarding() {
  const [step, setStep] = useState(0)
  const prefs = usePrefs()
  const finish = () => setPrefs({ onboarded: true })
  useBackHandler(step > 0, () => setStep((s) => s - 1))
  return (
    <div className="pt-safe pb-safe fixed inset-0 z-[80] flex flex-col bg-bg" role="dialog" aria-modal="true" aria-label="Welcome to Alone Space">
      <div className="flex justify-end px-3 pt-2">
        <Button variant="ghost" size="sm" onClick={finish}>
          Skip
        </Button>
      </div>
      <div key={step} className="anim-pop mx-auto flex w-full max-w-md flex-1 flex-col justify-center overflow-y-auto px-7">
        {step === 0 && (
          <>
            <div className="mb-8 flex justify-center">
              <div className="rounded-[28px] shadow-[0_12px_40px_rgb(108_95_151_/_0.35)]">
                <Logo size={112} />
              </div>
            </div>
            <h1 className="serif text-center text-4xl leading-tight">Welcome to Alone Space</h1>
            <p className="mt-4 text-center text-lg text-muted">A private space to slow down and reconnect with yourself.</p>
            <p className="serif mt-10 text-center text-base italic text-muted">“Being alone is not always loneliness. Sometimes, it is a space to reconnect with yourself.”</p>
          </>
        )}
        {step === 1 && (
          <>
            <div className="mb-8 flex justify-center">
              <span className="flex h-24 w-24 items-center justify-center rounded-full bg-lav-soft text-lav">
                <Lock size={40} strokeWidth={1.5} />
              </span>
            </div>
            <h1 className="serif text-center text-4xl leading-tight">Your thoughts stay yours</h1>
            <p className="mt-4 text-center text-lg text-muted">Your journal, moods and sessions are stored only on this device. There is no account, no cloud and no tracking.</p>
            <p className="mt-6 text-center text-sm text-muted">
              Android keeps app data private to this app, but it is not the same as encryption. You can export a copy whenever you want. Alone Space is a self-reflection tool, not a medical or therapy service.
            </p>
          </>
        )}
        {step === 2 && (
          <>
            <h1 className="serif text-center text-4xl leading-tight">Make this space your own</h1>
            <p className="mt-3 text-center text-muted">You can change these any time in Settings.</p>
            <h2 className="mb-2 mt-8 text-sm font-medium">Theme</h2>
            <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="Theme">
              {THEME_OPTIONS.map(({ value, label, icon: Icon }) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={prefs.theme === value}
                  onClick={() => setPrefs({ theme: value })}
                  className={cx('flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-2xl border text-sm', prefs.theme === value ? 'border-accent bg-accent-soft font-semibold' : 'border-line bg-surface text-muted')}
                >
                  <Icon size={20} />
                  {label}
                </button>
              ))}
            </div>
            <h2 className="mb-2 mt-6 text-sm font-medium">Default solitude session</h2>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Default session length">
              {PRESET_MINUTES.map((m) => (
                <Chip key={m} active={prefs.defaultDuration === m} onClick={() => setPrefs({ defaultDuration: m })}>
                  {m} min
                </Chip>
              ))}
            </div>
          </>
        )}
      </div>
      <div className="mx-auto w-full max-w-md px-7 pb-6">
        <div className="mb-5 flex justify-center gap-2" aria-hidden>
          {[0, 1, 2].map((i) => (
            <span key={i} className={cx('h-1.5 rounded-full transition-all', i === step ? 'w-6 bg-accent' : 'w-1.5 bg-line')} />
          ))}
        </div>
        <Button variant="primary" size="lg" className="w-full" onClick={() => (step < 2 ? setStep(step + 1) : finish())}>
          {step < 2 ? 'Continue' : 'Enter Alone Space'}
          {step < 2 && <ChevronRight size={18} />}
        </Button>
        <p className="mt-3 text-center text-xs text-muted">Step {step + 1} of 3</p>
      </div>
    </div>
  )
}

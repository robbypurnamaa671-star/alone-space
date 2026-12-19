import { Download, Info, Lock, ShieldCheck, Trash2, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { Button, Card, Chip, confirmDialog, Label, MenuRow, Notice, Page, Section, Segmented, Select, Sheet, Toggle } from '../../components/ui'
import { CATEGORY_INFO, PRESET_MINUTES, SOUND_INFO } from '../../content/labels'
import { THEME_OPTIONS } from '../../screens/Onboarding'
import { canLock, lockSupported, unlock } from '../../services/applock'
import * as player from '../../services/audio/player'
import { ensurePermission, notificationsSupported, setDailyReminder } from '../../services/notifications'
import { exportFile, readFileText } from '../../services/share'
import { discardSession } from '../../services/solitude'
import { clearAllData, getData, getPrefs, getSoundPrefs, replaceData, setPrefs, setSoundPrefs, useData, usePrefs, useSoundPrefs } from '../../services/store'
import { toast } from '../../services/toast'
import { backupFilename, buildBackup, mergeData, parseBackup, type ParsedBackup } from '../../storage/backup'
import { SESSION_CATEGORIES, SOUND_IDS, type FontSize, type SoundId } from '../../types/models'
import { cx } from '../../utils/util'

const FONT: { value: FontSize; label: string }[] = [
  { value: 'small', label: 'Small' },
  { value: 'default', label: 'Default' },
  { value: 'large', label: 'Large' },
  { value: 'xlarge', label: 'Larger' },
]

export default function SettingsScreen() {
  const nav = useNavigate()
  const prefs = usePrefs()
  const sp = useSoundPrefs()
  const data = useData()
  const file = useRef<HTMLInputElement>(null)
  const [incoming, setIncoming] = useState<Extract<ParsedBackup, { ok: true }> | null>(null)
  const [applySettings, setApplySettings] = useState(true)
  const native = notificationsSupported()

  const toggleReminder = async (on: boolean) => {
    if (on && !(await ensurePermission())) return toast('Notifications are turned off for Alone Space in Android settings.', 'error')
    setPrefs({ reminderEnabled: on })
    await setDailyReminder(on, prefs.reminderTime)
    if (on) toast(`A gentle reminder will appear daily at ${prefs.reminderTime}.`)
  }
  const setReminderTime = async (t: string) => {
    if (!/^\d{2}:\d{2}$/.test(t)) return
    setPrefs({ reminderTime: t })
    if (prefs.reminderEnabled) await setDailyReminder(true, t)
  }
  const toggleSessionNotif = async (on: boolean) => {
    if (on && !(await ensurePermission())) return toast('Notifications are turned off for Alone Space in Android settings.', 'error')
    setPrefs({ sessionEndNotification: on })
  }
  const toggleLock = async (on: boolean) => {
    if (on) {
      if (!(await canLock())) return toast('Set up a screen lock or fingerprint on this phone first.', 'error')
      if (!(await unlock())) return
    }
    setPrefs({ appLock: on })
    toast(on ? 'App lock is on' : 'App lock is off')
  }

  const doExport = async () => {
    try {
      const json = JSON.stringify(buildBackup(getData(), getPrefs(), getSoundPrefs()), null, 2)
      toast(await exportFile(backupFilename(), json))
    } catch {
      toast('The backup could not be created.', 'error')
    }
  }
  const pick = async (f: File | undefined) => {
    if (!f) return
    if (f.size > 50 * 1024 * 1024) return toast('This file is too large to be an Alone Space backup.', 'error')
    try {
      const res = parseBackup(await readFileText(f))
      if (!res.ok) return toast(res.error, 'error')
      setIncoming(res)
    } catch {
      toast('The file could not be read.', 'error')
    } finally {
      if (file.current) file.current.value = ''
    }
  }
  const doImport = async (mode: 'replace' | 'merge') => {
    if (!incoming) return
    if (mode === 'replace' && !(await confirmDialog({ title: 'Replace everything?', text: 'All current entries on this device will be replaced by the backup. This cannot be undone. Export a backup first if you want to keep them.', confirm: 'Replace', danger: true }))) return
    const next = mode === 'replace' ? { ...incoming.data, drafts: getData().drafts } : mergeData(getData(), incoming.data)
    const ok = await replaceData(next)
    if (!ok) return toast('Import failed. Nothing was changed.', 'error')
    if (applySettings) {
      setPrefs({ ...incoming.preferences, onboarded: true, appLock: getPrefs().appLock, reminderEnabled: false, sessionEndNotification: false })
      setSoundPrefs(incoming.soundPreferences)
      setDailyReminder(false, '')
    }
    setIncoming(null)
    toast(`Backup ${mode === 'replace' ? 'restored' : 'merged'}${incoming.dropped ? `, ${incoming.dropped} invalid record(s) skipped` : ''}.`)
  }
  const clearAll = async () => {
    if (!(await confirmDialog({ title: 'Clear all data?', text: 'Every journal entry, check-in, session, thought and intention will be permanently deleted from this device, along with your settings.', confirm: 'Continue', danger: true }))) return
    if (!(await confirmDialog({ title: 'Are you completely sure?', text: 'This cannot be undone. There is no copy unless you exported a backup.', confirm: 'Delete everything', danger: true }))) return
    discardSession()
    player.stop(0.5)
    await setDailyReminder(false, '')
    const ok = await clearAllData()
    toast(ok ? 'All data has been cleared.' : 'Could not clear data. Please try again.', ok ? 'ok' : 'error')
  }

  const total = data.journal.length + data.moods.length + data.solitude.length + data.breathing.length + data.thoughts.length + data.intentions.length

  return (
    <Page title="Settings" subtitle="Your personal sanctuary">
      <Section title="Appearance">
        <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="Theme">
          {THEME_OPTIONS.map(({ value, label, icon: Icon }) => (
            <button key={value} type="button" role="radio" aria-checked={prefs.theme === value} onClick={() => setPrefs({ theme: value })}
              className={cx('flex min-h-18 flex-col items-center justify-center gap-1.5 rounded-2xl border py-3 text-sm', prefs.theme === value ? 'border-accent bg-accent-soft font-semibold' : 'border-line bg-surface text-muted')}>
              <Icon size={20} /> {label}
            </button>
          ))}
        </div>
        <Label label="Text size" group>
          <div className="mt-3" />
          <Segmented value={prefs.fontSize} onChange={(fontSize) => setPrefs({ fontSize })} options={FONT} />
        </Label>
        <Card className="!py-1">
          <Toggle checked={prefs.reducedMotion} onChange={(v) => setPrefs({ reducedMotion: v })} label="Reduce motion" hint="Turns off moving circles and screen animations" />
        </Card>
      </Section>

      <Section title="Sessions and sound">
        <Label label="Default session length" group>
          <div className="flex flex-wrap gap-2">
            {PRESET_MINUTES.map((m) => <Chip key={m} active={prefs.defaultDuration === m} onClick={() => setPrefs({ defaultDuration: m })}>{m} min</Chip>)}
          </div>
        </Label>
        <Label label="Default kind of session">
          <Select value={prefs.defaultCategory} onChange={(defaultCategory) => setPrefs({ defaultCategory })} options={SESSION_CATEGORIES.filter((c) => c !== 'custom').map((c) => ({ value: c, label: CATEGORY_INFO[c].label }))} />
        </Label>
        <Label label="Default ambient sound">
          <Select value={sp.defaultSound ?? 'none'} onChange={(v) => setSoundPrefs({ defaultSound: v === 'none' ? null : (v as SoundId) })} options={[{ value: 'none', label: 'Silence' }, ...SOUND_IDS.map((s) => ({ value: s, label: SOUND_INFO[s].label }))]} />
        </Label>
        <Card className="divide-y divide-line !py-1">
          <Toggle checked={prefs.breathingGuideDefault} onChange={(v) => setPrefs({ breathingGuideDefault: v })} label="Breathing guidance in sessions" />
          <Toggle checked={prefs.completionChime} onChange={(v) => setPrefs({ completionChime: v })} label="Soft chime when a session ends" />
          <Toggle checked={sp.backgroundPlayback} onChange={(v) => setSoundPrefs({ backgroundPlayback: v })} label="Play sounds in the background" hint="Where Android allows it" />
        </Card>
      </Section>

      <Section title="Reminders">
        {!native && <Notice className="mb-3">Reminders and notifications work in the Android app.</Notice>}
        <Card className="divide-y divide-line !py-1">
          <Toggle checked={prefs.reminderEnabled} onChange={toggleReminder} label="Daily gentle reminder" hint="Off by default. One quiet notification a day, never more." />
          {prefs.reminderEnabled && (
            <label className="flex items-center justify-between py-3 text-[0.9375rem]">
              Reminder time
              <input type="time" value={prefs.reminderTime} onChange={(e) => setReminderTime(e.target.value)} className="rounded-xl border border-line bg-surface px-3 py-2" />
            </label>
          )}
          <Toggle checked={prefs.sessionEndNotification} onChange={toggleSessionNotif} label="Notify when a session ends" hint="Useful when your screen is locked" />
        </Card>
      </Section>

      <Section title="Privacy and security">
        <Card className="overflow-hidden !p-0">
          {lockSupported() ? (
            <div className="px-4 py-1">
              <Toggle checked={prefs.appLock} onChange={toggleLock} label="App lock" hint="Ask for your fingerprint, face or screen lock when opening the app" />
            </div>
          ) : (
            <div className="flex items-center gap-3 px-4 py-3 text-sm text-muted"><Lock size={18} /> App lock is available in the Android app.</div>
          )}
          <div className="border-t border-line" />
          <MenuRow icon={<ShieldCheck size={20} />} title="Privacy and your data" sub="What is stored, where, and what is not" onClick={() => nav('/settings/privacy')} />
        </Card>
      </Section>

      <Section title="Your data">
        <p className="mb-3 px-1 text-sm text-muted">{total} record{total === 1 ? '' : 's'} stored on this device.</p>
        <div className="grid grid-cols-2 gap-2">
          <Button icon={<Download size={18} />} onClick={doExport}>Export backup</Button>
          <Button icon={<Upload size={18} />} onClick={() => file.current?.click()}>Import backup</Button>
        </div>
        <input ref={file} type="file" accept="application/json,.json" className="hidden" aria-hidden tabIndex={-1} onChange={(e) => pick(e.target.files?.[0])} />
        <p className="mt-2 px-1 text-xs text-muted">Backups are plain, readable JSON files and are not encrypted. Keep them somewhere safe.</p>
        <Button variant="danger" className="mt-4 w-full" icon={<Trash2 size={18} />} onClick={clearAll}>Clear all data</Button>
      </Section>

      <Section title="About">
        <Card className="text-sm">
          <p className="flex items-center gap-2 font-medium"><Info size={16} /> Alone Space 1.0.0</p>
          <p className="mt-2 text-muted">A private space for solitude and self-reflection. Alone Space is not a medical, therapy or crisis service, and nothing in it is a diagnosis. If you are struggling, please reach out to someone you trust or a qualified professional.</p>
        </Card>
      </Section>

      <Sheet open={!!incoming} onClose={() => setIncoming(null)} title="Import backup">
        {incoming && (
          <>
            <p className="text-sm text-muted">{incoming.exportedAt ? `Exported ${new Date(incoming.exportedAt).toLocaleString('en-GB')}` : 'Export date unknown'}</p>
            <ul className="mt-3 grid grid-cols-2 gap-2 text-sm">
              {([['journal', 'Journal entries'], ['moods', 'Check-ins'], ['solitude', 'Solitude sessions'], ['breathing', 'Breathing sessions'], ['thoughts', 'Thoughts'], ['intentions', 'Intentions']] as const).map(([k, l]) => (
                <li key={k} className="rounded-xl bg-surface-2 px-3 py-2"><span className="font-semibold">{incoming.counts[k]}</span> {l}</li>
              ))}
            </ul>
            {incoming.dropped > 0 && <Notice tone="warn" className="mt-3">{incoming.dropped} invalid record(s) in the file will be skipped.</Notice>}
            <Toggle checked={applySettings} onChange={setApplySettings} label="Also use the backup's settings" hint="Theme, text size and session defaults" />
            <div className="mt-3 flex flex-col gap-2">
              <Button variant="primary" onClick={() => doImport('merge')}>Merge with current data</Button>
              <Button onClick={() => doImport('replace')}>Replace current data</Button>
            </div>
            <p className="mt-2 text-xs text-muted">Merge keeps everything on this device and adds what is new from the file.</p>
          </>
        )}
      </Sheet>
    </Page>
  )
}

import { App as CapApp } from '@capacitor/app'
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core'
import { Keyboard } from '@capacitor/keyboard'
import { BookOpen, ChartNoAxesColumn, Moon, Settings as SettingsIcon } from 'lucide-react'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { HashRouter, Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router'
import { MiniPlayer } from './components/bits'
import { ConfirmHost, Toasts } from './components/ui'
import LockScreen from './screens/LockScreen'
import Onboarding from './screens/Onboarding'
import { isAuthenticating } from './services/applock'
import * as player from './services/audio/player'
import { popBackHandler } from './services/back'
import { setDailyReminder } from './services/notifications'
import { finishSession, getActive } from './services/solitude'
import { getPrefs, getSoundPrefs, startupDropped, usePrefs, useStorageError } from './services/store'
import { toast } from './services/toast'
import { isFinished } from './utils/timer'
import { cx } from './utils/util'
import Space from './features/space/SpaceScreen'
import JournalList from './features/journal/JournalList'

const loaders = {
  JournalEditor: () => import('./features/journal/JournalEditor'),
  JournalView: () => import('./features/journal/JournalView'),
  Insights: () => import('./features/insights/InsightsScreen'),
  Settings: () => import('./features/settings/SettingsScreen'),
  Privacy: () => import('./features/settings/PrivacyScreen'),
  SolitudeSetup: () => import('./features/solitude/SolitudeSetup'),
  SolitudeRun: () => import('./features/solitude/SolitudeRun'),
  SolitudeDone: () => import('./features/solitude/SolitudeDone'),
  Breathing: () => import('./features/breathing/BreathingSetup'),
  BreathingRun: () => import('./features/breathing/BreathingRun'),
  Sounds: () => import('./features/soundscape/SoundsScreen'),
  Thoughts: () => import('./features/thoughts/ThoughtsScreen'),
  Mood: () => import('./features/mood/MoodScreen'),
  MoodCheckIn: () => import('./features/mood/MoodCheckIn'),
  Intentions: () => import('./features/intentions/IntentionsScreen'),
}
const L = Object.fromEntries(Object.entries(loaders).map(([k, v]) => [k, lazy(v)])) as unknown as { [K in keyof typeof loaders]: React.LazyExoticComponent<React.ComponentType> }

const TABS = [
  { to: '/', label: 'Space', icon: Moon, match: (p: string) => p === '/' || ['/solitude', '/breathing', '/sounds', '/thoughts', '/mood', '/intentions'].some((r) => p.startsWith(r)) },
  { to: '/journal', label: 'Journal', icon: BookOpen, match: (p: string) => p.startsWith('/journal') },
  { to: '/insights', label: 'Insights', icon: ChartNoAxesColumn, match: (p: string) => p.startsWith('/insights') },
  { to: '/settings', label: 'Settings', icon: SettingsIcon, match: (p: string) => p.startsWith('/settings') },
]
const ROOTS = new Set(TABS.map((t) => t.to))
const FULLSCREEN = [/^\/solitude\/run/, /^\/solitude\/done/, /^\/breathing\/run/, /^\/journal\/new/, /^\/journal\/[^/]+\/edit/, /^\/mood\/new/]

function useAppearance() {
  const { theme, fontSize, reducedMotion } = usePrefs()
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && mq.matches)
      const root = document.documentElement
      root.classList.toggle('dark', dark)
      root.classList.toggle('theme-sepia', theme === 'sepia')
      const bg = dark ? '#151b2b' : theme === 'sepia' ? '#efe4cf' : '#f4f0e8'
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg)
      if (Capacitor.isNativePlatform()) SystemBars.setStyle({ style: dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {})
    }
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [theme])
  useEffect(() => {
    const root = document.documentElement
    for (const s of ['small', 'large', 'xlarge']) root.classList.toggle(`fs-${s}`, fontSize === s)
  }, [fontSize])
  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', reducedMotion)
  }, [reducedMotion])
}

function useAndroidBack() {
  const nav = useNavigate()
  const loc = useLocation()
  const path = useRef(loc.pathname)
  useEffect(() => {
    path.current = loc.pathname
  }, [loc.pathname])
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return
    const sub = CapApp.addListener('backButton', ({ canGoBack }) => {
      if (popBackHandler()) return
      // Screens such as the running session and the editor handle back themselves.
      if (window.dispatchEvent(new CustomEvent('app-back', { cancelable: true })) === false) return
      const p = path.current
      if (p === '/') CapApp.exitApp()
      else if (ROOTS.has(p) || !canGoBack) nav('/', { replace: true })
      else nav(-1)
    })
    return () => {
      sub.then((s) => s.remove())
    }
  }, [nav])
}

/** Hide the bottom navigation while the on-screen keyboard is open. */
function useKeyboardOpen() {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (Capacitor.isNativePlatform()) {
      const a = Keyboard.addListener('keyboardWillShow', () => setOpen(true))
      const b = Keyboard.addListener('keyboardWillHide', () => setOpen(false))
      return () => {
        a.then((h) => h.remove())
        b.then((h) => h.remove())
      }
    }
    const vv = window.visualViewport
    if (!vv) return
    const on = () => setOpen(window.innerHeight - vv.height > 150)
    vv.addEventListener('resize', on)
    return () => vv.removeEventListener('resize', on)
  }, [])
  return open
}

const LOCK_GRACE_MS = 30000

/** Lifecycle: app lock, background audio, finishing a session that ended in the background. */
function useLifecycle(setLocked: (v: boolean) => void) {
  const nav = useNavigate()
  const hiddenAt = useRef(0)
  useEffect(() => {
    const finishIfDue = async () => {
      const a = getActive()
      if (!a || a.timer.pausedAt !== null || !isFinished(a.timer)) return
      const rec = await finishSession()
      if (!rec) return
      if (getPrefs().completionChime && document.visibilityState === 'visible') player.chime()
      nav(`/solitude/done/${rec.id}`, { replace: true })
    }
    const iv = setInterval(finishIfDue, 1000)
    const onPause = () => {
      if (isAuthenticating()) return
      hiddenAt.current = Date.now()
      window.dispatchEvent(new Event('app-pause'))
      if (!getSoundPrefs().backgroundPlayback) player.suspendOutput(true)
    }
    const onResume = () => {
      if (isAuthenticating()) return
      if (!getSoundPrefs().backgroundPlayback) player.suspendOutput(false)
      player.resync()
      if (getPrefs().appLock && Capacitor.isNativePlatform() && hiddenAt.current && Date.now() - hiddenAt.current > LOCK_GRACE_MS) setLocked(true)
      finishIfDue()
    }
    if (Capacitor.isNativePlatform()) {
      const sub = CapApp.addListener('appStateChange', ({ isActive }) => (isActive ? onResume() : onPause()))
      return () => {
        clearInterval(iv)
        sub.then((h) => h.remove())
      }
    }
    const onVis = () => (document.visibilityState === 'hidden' ? onPause() : onResume())
    document.addEventListener('visibilitychange', onVis)
    return () => {
      clearInterval(iv)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [nav, setLocked])
}

function BottomNav({ hidden }: { hidden: boolean }) {
  const { pathname } = useLocation()
  if (hidden || FULLSCREEN.some((r) => r.test(pathname))) return null
  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line/60 bg-bg/95 backdrop-blur" aria-label="Main navigation">
      <div className="mx-auto flex max-w-3xl">
        {TABS.map(({ to, label, icon: Icon, match }) => {
          const active = match(pathname)
          return (
            <Link
              key={to}
              to={to}
              replace={ROOTS.has(pathname)}
              aria-current={active ? 'page' : undefined}
              className={cx('flex min-h-16 min-w-0 flex-1 flex-col items-center justify-center gap-1 py-1 text-[0.6875rem] font-medium', active ? 'text-ink' : 'text-muted')}
            >
              <span className={cx('flex h-8 w-16 items-center justify-center rounded-full transition', active && 'bg-lav-soft')}>
                <Icon size={20} strokeWidth={active ? 2.2 : 1.8} />
              </span>
              <span className="max-w-full truncate px-0.5">{label}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}

function Shell() {
  const prefs = usePrefs()
  const [locked, setLocked] = useState(() => prefs.appLock && Capacitor.isNativePlatform())
  useAppearance()
  useAndroidBack()
  useLifecycle(setLocked)
  const kb = useKeyboardOpen()
  const storageError = useStorageError()
  const loc = useLocation()
  useEffect(() => {
    if (startupDropped > 0) toast(`${startupDropped} damaged record(s) could not be read and were skipped.`, 'error')
    const t = setTimeout(() => Object.values(loaders).forEach((l) => l().catch(() => {})), 1200)
    // Re-apply the daily reminder in case the system cleared it.
    const p = getPrefs()
    if (p.reminderEnabled) setDailyReminder(true, p.reminderTime)
    player.setVolume(getSoundPrefs().volume)
    return () => clearTimeout(t)
  }, [])
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [loc.pathname])
  if (locked) return <LockScreen onUnlock={() => setLocked(false)} />
  return (
    <div className="px-safe min-h-full">
      {storageError && (
        <div role="alert" className="pt-safe fixed inset-x-0 top-0 z-40 bg-danger px-4 py-2 text-center text-sm text-white">
          Saving to device storage failed. Free up space, then export a backup in Settings.
        </div>
      )}
      <Suspense fallback={<div className="p-8 text-center text-muted">One moment…</div>}>
        <Routes>
          <Route path="/" element={<Space />} />
          <Route path="/solitude" element={<L.SolitudeSetup />} />
          <Route path="/solitude/run" element={<L.SolitudeRun />} />
          <Route path="/solitude/done/:id" element={<L.SolitudeDone />} />
          <Route path="/breathing" element={<L.Breathing />} />
          <Route path="/breathing/run" element={<L.BreathingRun />} />
          <Route path="/sounds" element={<L.Sounds />} />
          <Route path="/thoughts" element={<L.Thoughts />} />
          <Route path="/mood" element={<L.Mood />} />
          <Route path="/mood/new" element={<L.MoodCheckIn />} />
          <Route path="/intentions" element={<L.Intentions />} />
          <Route path="/journal" element={<JournalList />} />
          <Route path="/journal/new" element={<L.JournalEditor />} />
          <Route path="/journal/:id" element={<L.JournalView />} />
          <Route path="/journal/:id/edit" element={<L.JournalEditor />} />
          <Route path="/insights" element={<L.Insights />} />
          <Route path="/settings" element={<L.Settings />} />
          <Route path="/settings/privacy" element={<L.Privacy />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      <MiniPlayer />
      <BottomNav hidden={kb} />
      <ConfirmHost />
      <Toasts />
      {!prefs.onboarded && <Onboarding />}
    </div>
  )
}

export default function App() {
  return (
    <HashRouter>
      <Shell />
    </HashRouter>
  )
}

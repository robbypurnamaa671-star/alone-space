// Local notifications, used only after the user turns them on in Settings.
// Nothing is sent over a network; Android shows them from the device itself.
import { Capacitor } from '@capacitor/core'
import { LocalNotifications } from '@capacitor/local-notifications'

const SESSION_END_ID = 1001
const REMINDER_ID = 2001
const native = () => Capacitor.isNativePlatform()

export const notificationsSupported = native

/** Ask for permission. Returns true when notifications may be shown. */
export async function ensurePermission(): Promise<boolean> {
  if (!native()) return false
  try {
    let p = await LocalNotifications.checkPermissions()
    if (p.display !== 'granted') p = await LocalNotifications.requestPermissions()
    return p.display === 'granted'
  } catch {
    return false
  }
}

export async function scheduleSessionEnd(at: number, label: string) {
  if (!native()) return
  try {
    await LocalNotifications.cancel({ notifications: [{ id: SESSION_END_ID }] })
    if (at <= Date.now() + 1000) return
    await LocalNotifications.schedule({
      notifications: [{ id: SESSION_END_ID, title: 'Your session has ended', body: `${label} is complete. Take your time coming back.`, schedule: { at: new Date(at), allowWhileIdle: true } }],
    })
  } catch { /* notifications are optional */ }
}

export async function cancelSessionEnd() {
  if (!native()) return
  await LocalNotifications.cancel({ notifications: [{ id: SESSION_END_ID }] }).catch(() => {})
}

export async function setDailyReminder(enabled: boolean, time: string) {
  if (!native()) return
  try {
    await LocalNotifications.cancel({ notifications: [{ id: REMINDER_ID }] })
    if (!enabled) return
    const [hour, minute] = time.split(':').map(Number)
    await LocalNotifications.schedule({
      notifications: [{ id: REMINDER_ID, title: 'Alone Space', body: 'Your space is here whenever you want it.', schedule: { on: { hour, minute }, allowWhileIdle: true } }],
    })
  } catch { /* optional */ }
}

// Optional app lock using Android's own biometric or screen-lock prompt
// (BiometricPrompt with device-credential fallback). The app never sees or
// stores a fingerprint, PIN or password. The lock hides the app's screens;
// it does not encrypt stored data.
import { BiometricAuth } from '@aparajita/capacitor-biometric-auth'
import { Capacitor } from '@capacitor/core'

export const lockSupported = () => Capacitor.isNativePlatform()

/** True when the device has a fingerprint, face unlock or screen lock set up. */
export async function canLock(): Promise<boolean> {
  if (!lockSupported()) return false
  try {
    const r = await BiometricAuth.checkBiometry()
    return r.isAvailable || r.deviceIsSecure
  } catch {
    return false
  }
}

export async function authenticate(): Promise<boolean> {
  if (!lockSupported()) return true
  try {
    await BiometricAuth.authenticate({
      reason: 'Unlock Alone Space',
      androidTitle: 'Unlock Alone Space',
      androidSubtitle: 'Use your fingerprint, face or screen lock',
      allowDeviceCredential: true,
      androidConfirmationRequired: false,
    })
    return true
  } catch {
    return false
  }
}

let authenticating = false
/** True while the system unlock prompt is open (it pauses and resumes the app). */
export const isAuthenticating = () => authenticating

export async function unlock(): Promise<boolean> {
  authenticating = true
  try {
    return await authenticate()
  } finally {
    // The prompt's own pause/resume events arrive just after it closes.
    setTimeout(() => (authenticating = false), 800)
  }
}

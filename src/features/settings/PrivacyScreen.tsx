import { Card, Page, Section } from '../../components/ui'

const ITEMS: [string, string][] = [
  ['What is stored', 'Your journal entries, mood check-ins, solitude and breathing sessions, parked thoughts, intentions and settings. Nothing else.'],
  ['Where it is stored', 'Only on this device, inside the app’s private storage (IndexedDB for your entries, local storage for settings). There is no account, no server and no cloud copy.'],
  ['Is it encrypted?', 'Android keeps each app’s data separate from other apps, so other apps cannot read it under normal conditions. This is not the same as encryption: Alone Space does not add its own encryption. Anyone with full access to your unlocked phone, or to a backup file you export, could read it.'],
  ['App lock', 'If you turn on app lock, Android’s own fingerprint, face or screen-lock prompt is shown when the app opens. Alone Space never sees or stores your fingerprint, PIN or password. The lock hides the app; it does not encrypt your data.'],
  ['Backups', 'Exported backups are plain JSON files that you choose where to save or send. Keep them somewhere private. Device backups by Android are turned off for this app so your journal is not copied to a cloud account without your choice.'],
  ['Network', 'The Android app does not request internet access. Nothing you write is sent anywhere, and there are no ads, analytics or tracking.'],
  ['Notifications', 'Off by default. If you turn on reminders, they are scheduled on the device and contain no personal content.'],
  ['Deleting', 'You can delete single entries, or clear everything in Settings. Uninstalling the app also removes all its data.'],
  ['Not a medical service', 'Alone Space is a self-reflection tool. It does not diagnose, treat or monitor any condition, and its summaries only count what you recorded. If you are struggling or feel unsafe, please contact someone you trust, a doctor, or your local emergency number.'],
]

export default function PrivacyScreen() {
  return (
    <Page title="Privacy and your data" back>
      <p className="serif mb-6 text-lg text-muted">Your thoughts stay yours. Here is exactly how.</p>
      <Section>
        <div className="space-y-3">
          {ITEMS.map(([t, d]) => (
            <Card key={t}>
              <h2 className="font-medium">{t}</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted">{d}</p>
            </Card>
          ))}
        </div>
      </Section>
    </Page>
  )
}

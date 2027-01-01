# Alone Space

A private personal space for solitude and self-reflection. Alone Space is an offline-first Android app (React + Capacitor) that helps you step away from distractions, spend intentional time alone, write privately, notice how you feel, and keep a few gentle personal routines.

> Being alone is not always loneliness. Sometimes, it is a space to reconnect with yourself.

No account, no backend, no cloud, no paid or AI APIs, no ads, no analytics, no subscriptions. Everything stays on the device unless you export it yourself. The Android build does not request the INTERNET permission.

Alone Space is a self-reflection tool, not a medical, therapy or crisis service.

## Stack

- React 19 + TypeScript, Vite 8, Tailwind CSS 4
- react-router (HashRouter, so routes work from Capacitor's local server), lucide-react line icons
- Fonts bundled locally: Inter (UI) and Newsreader (journal and headings), via Fontsource (SIL Open Font License)
- Capacitor 8 plugins: `@capacitor/app` (back button, lifecycle), `@capacitor/splash-screen`, `@capacitor/keyboard`, `@capacitor/local-notifications` (only after the user turns reminders on), `@capacitor/filesystem` + `@capacitor/share` (backup export), `@aparajita/capacitor-biometric-auth` (optional app lock with Android's own biometric / screen-lock prompt), core `SystemBars` (status and navigation bar styling, safe areas)
- IndexedDB for records, localStorage for preferences
- Web Audio API for ambient sound, which is generated on the device

Capacitor 8 is used on purpose: Capacitor 9's CLI needs Node 24+, and 8 is the line the other apps in this project use.

## Requirements

- Node.js 22 or newer and npm
- Android Studio (recent stable) with Android SDK 36, and JDK 21 (bundled with Android Studio)
- Capacitor 8 defaults: minSdk 24 (Android 7.0), target and compile SDK 36

## Install and develop

```bash
npm install
npm run dev            # browser preview at http://localhost:5173
npm test               # 24 unit tests (Vitest)
npm run lint           # oxlint
npm run build          # type-check + production web build into dist/
```

## Build for Android

```bash
npm install
npm run android:sync   # = npm run build && npx cap sync android
npm run android:open   # = npx cap open android  (opens Android Studio)
```

In Android Studio, wait for Gradle sync to finish, then:

- **Run on a phone or emulator:** press **Run ▶**.
- **Debug APK:** **Build > Build App Bundle(s) / APK(s) > Build APK(s)**. Output: `android/app/build/outputs/apk/debug/app-debug.apk`.
- **Release APK or Android App Bundle (AAB) for Google Play:** **Build > Generate Signed App Bundle / APK…**, choose *Android App Bundle* (or *APK*), create or select your upload keystore, choose the `release` variant. Output: `android/app/build/outputs/bundle/release/app-release.aab`.

From a terminal instead (needs `ANDROID_HOME` set to your SDK):

```bash
npm run android:sync
cd android
./gradlew assembleDebug      # debug APK
./gradlew bundleRelease      # release AAB (add your signing config first)
./gradlew assembleRelease    # release APK (add your signing config first)
```

Run `npm run android:sync` again after every change to the web code.

Icon and splash sources are the PNGs in `resources/` (the previous SVGs are kept in `resources/old/`). After replacing them, run `npx @capacitor/assets generate --android`. The full-screen opening artwork is `public/splash.webp`, shown by `index.html` and faded out by `src/splash.ts` (Android 12+ only allows an icon in the system splash).

## End-to-end test

```bash
npm run build && npx vite preview --port 4173 &
node scripts/smoke-test.mjs http://localhost:4173/ ./screenshots
```

73 checks in a phone-sized Chrome window with a controllable clock: onboarding (3 screens, skip, theme and default duration), quick mood check-in from home, journal (prompt, draft autosave and restore, mood, tags, favorite, search, mood and favorite filters, delete with confirmation and undo), persistence after reload, solitude session (category, duration, sound, breathing guide, pause really pauses, minimise, finishing while away by wall-clock time, reflection, ending early with the real time saved), breathing (phases, completion, saved), ambient sounds (play, sleep timer, mini player, stop), thought parking lot (park, resolve, archive, move into journal), intentions (create, mark done, today's focus on home), insights (real summary sentences, week/month, history and its filters, empty past month), settings (dark, sepia, text size, reduced motion, persistence after restart), JSON export, clear all with two confirmations, rejecting a foreign file, import by merge, the privacy page, no horizontal overflow at 320/412/768 px, no requests to other hosts, and no console errors.

## Features

Bottom navigation: **Space, Journal, Insights, Settings**. Space gives access to everything else, so the home screen stays calm.

- **Onboarding** (optional, Skip on every screen): welcome; "Your thoughts stay yours" (local storage, not encryption, not a medical service); theme and default session length. No sign-up of any kind.
- **Space (home):** time-based greeting, a daily reflection from a local collection, today's chosen intention, a large **Enter My Space** button that starts a session with your defaults in one tap (or returns to a running one), quick mood check-in, a "Write a thought" shortcut, a one-line summary of today, and the six tools.
- **Solitude Sessions:** Quiet Time, Deep Thinking, Meditation, Digital Detox, Emotional Reset, Personal Reflection, or a named Custom Session; 5/10/15/20/30/60 minutes or a custom length (1–180); optional ambient sound; optional breathing guidance inside the timer; start, pause, resume, end early (save or discard); circular countdown; screen kept awake in the foreground where supported; gentle completion screen with a soft chime; optional reflection with mood, optionally copied into the journal; full history with details and delete.
- **Timer reliability:** a running session is stored as timestamps (start, pause, paused total), never as a ticking counter, so it is exact after backgrounding, a locked screen, or closing the app. A session that ends while you are away is saved as complete when you return; optionally, a local notification tells you it ended.
- **Private Journal:** title, free writing, optional prompt (10 prompts, always skippable), optional mood and tags, favorites, edit and delete (with undo), search across title, text and tags (accent-insensitive, every word must match), filters by mood, date range, tag and favorites, newest or oldest first, grouped by month. Drafts save automatically while you type, when the app goes to the background and when you leave the editor, and are restored next time.
- **Mood and Energy Check-In:** nine moods (each with a word and its own symbol, never colour alone), optional energy 1–5, optional influences, optional note; weekly and monthly summaries (counts, average energy, common influences) with a plain note that they are not a diagnosis.
- **Thought Parking Lot:** quick capture in six categories; resolve, reopen, archive, edit, delete, or move a thought into a new journal entry. Deliberately not a task manager.
- **Breathing Space:** expanding and contracting circle, three comfortable patterns (5–5, 4–6, and 4 in / 2 rest / 6 out, with no forced holds), 1–15 minutes, pause and stop, optional soft tone cues, reduced-motion friendly.
- **Ambient Soundscape:** Gentle Rain, Forest Ambience, Ocean Waves, Nighttime Nature, Fireplace, Wind, Soft White Noise; play/pause, volume, seamless looping, fade-in and fade-out, sleep timer (fades out over the last 10 seconds, scheduled on the audio clock), background playback where Android allows it, mini player, and integration with Solitude Sessions.
- **Personal Intentions:** create, edit, daily or one-time, mark done, a quiet 7-day view ("kept on 4 of the last 7 days"), choose one as today's focus, archive, delete. No streaks, rankings or guilt-inducing reminders.
- **Insights:** week or month (step back through past periods), plain factual sentences ("You spent 1 h 25 min in solitude this week."), totals, minutes of solitude per day, mood breakdown, and a combined history of sessions, journal entries, check-ins, completed intentions and breathing sessions with type filters. All numbers come from your own records; ties are not turned into a "top mood"; nothing is interpreted.
- **Settings:** light, dark, system and warm sepia themes; four text sizes; reduce motion; default session length, kind and sound; breathing guidance default; completion chime; background playback; optional daily reminder (off by default, one a day); optional session-end notification; optional app lock; privacy information; JSON export; JSON import (validated, preview of counts, merge or replace); clear all data (two confirmations).

## Design

Deep Midnight `#151B2B`, Muted Lavender `#A69BC9`, Soft Sage `#9EAD9C`, Warm Ivory `#F4F0E8`, Dusty Blue `#8295AC` and Charcoal `#24272D` are used sparingly. Light mode is warm ivory with charcoal text (no pure white). Dark mode is its own palette of deep navy, muted lavender and soft off-white text. Text colours were checked for WCAG AA contrast (4.5:1 or more) in light, dark and sepia themes.

The icon is a lit window in a dark room with the app name (`resources/icon-only.png`; `icon-foreground.png` is the version that fits a circular mask). The splash is the same room with an empty chair in the window light.

Accessibility: text scales with the text-size setting, screen-reader labels on icon buttons, radio and switch roles on choices, live regions for the timers, visible focus rings, touch targets of at least 44 px, and reduced motion from either the system setting or the in-app switch.

## Data and privacy

- **Models** (`src/types/models.ts`): `UserPreferences`, `SoundPreferences`, `JournalEntry`, `MoodCheckIn`, `SolitudeSession`, `BreathingSession`, `ThoughtItem`, `PersonalIntention`, `JournalDraft`. Every record has a unique id and `createdAt` / `updatedAt` timestamps.
- **IndexedDB** database `alone-space`, one object store per collection plus `meta`. Schema changes run through numbered migrations (`src/storage/db.ts`) that only add stores or transform records, so updates never drop data. If IndexedDB cannot be opened, a localStorage fallback keeps the app working.
- **Validation** (`src/storage/validate.ts`) runs on every load and import. Invalid records are skipped and counted, duplicates keep the newest version, and lengths are capped.
- **Backups** (`src/storage/backup.ts`) are versioned JSON (`backupVersion`), with migrations for older formats and a clear message for files from newer versions. Drafts are not exported.
- **Storage errors** show a banner and a message instead of failing silently. Journal text is never written to the console.
- Android isolates each app's storage, so other apps cannot read it under normal conditions. **This is not encryption**, and the app says so. Android cloud backup and device transfer are turned off (`allowBackup="false"` plus data extraction rules) because the journal is private; users make their own backups with Export.
- The optional app lock uses Android's BiometricPrompt with screen-lock fallback. The app never sees or stores fingerprints, PINs or passwords. The lock hides the app after it has been in the background for more than 30 seconds; it does not encrypt data.

### Android permissions

| Permission | Why |
| --- | --- |
| `POST_NOTIFICATIONS` | Only requested when you turn on a reminder or session-end notification |
| `RECEIVE_BOOT_COMPLETED`, `WAKE_LOCK` | Added by the notifications plugin to keep scheduled reminders after a restart |
| `USE_BIOMETRIC` / `USE_FINGERPRINT` | Added by the app-lock plugin; used only if you turn on app lock |
| `WRITE/READ_EXTERNAL_STORAGE` (Android 10 and older only) | Saving a backup to Documents |

`INTERNET`, `SCHEDULE_EXACT_ALARM` and `USE_EXACT_ALARM` are explicitly removed.

## Ambient audio

The seven soundscapes are synthesised on the device (`src/services/audio/generate.ts`) from seeded noise, filters and short events such as drops, crackles, chirps and cricket pulses, rendered into a 24-second stereo loop with an equal-power crossfade so the loop point is inaudible. The app therefore ships no recorded audio and needs no audio licence. 

**To use recorded audio instead:** add licensed files (for example CC0 recordings) under `src/assets/sounds/`, then in `src/services/audio/player.ts` change `bufferFor()` to `fetch()` the bundled file and `decodeAudioData()` it instead of calling `renderLoop()`. Everything else (fades, volume, sleep timer, session integration) stays the same. Keep the licence of each file with it.

## Project layout

```
src/
  components/   UI kit, mood picker, ring, charts, mini player, logo
  screens/      onboarding, lock screen
  features/     space, journal, mood, solitude, breathing, soundscape, thoughts, intentions, insights, settings
  hooks/        useNow
  services/     store, solitude session, audio (generator + player), notifications, app lock, sharing, back handling, toasts
  storage/      IndexedDB + migrations, preferences, validation, backup
  types/        typed data models
  utils/        dates, timer maths, insights, journal search, greeting
  content/      labels, quotes, prompts
  styles/       design tokens and themes
  test/         Vitest unit tests
scripts/        end-to-end smoke test (Playwright + Chrome)
resources/      icon and splash sources
android/        Capacitor Android Studio project
```

## Limitations

- The APK and AAB were not built in the development environment (the Android SDK download host was not reachable there). The web build, unit tests, end-to-end tests and `npx cap sync android` all succeed; build the APK/AAB in Android Studio as described above. Test on a real device before publishing.
- Background audio relies on the Android WebView continuing to play when the app is in the background. This works on most devices, but some manufacturers' battery savers may pause it. The session timer itself is unaffected.
- Reminders and session-end notifications are inexact by design (no exact-alarm permission), so they can arrive a few minutes late on devices in deep sleep.
- App lock, notifications and the share sheet only work in the Android app; in a desktop browser they are hidden or fall back to a file download.
- Soundscapes are synthesised, so they are calm and pleasant but not field recordings (see "Ambient audio" to swap in recorded files).
- Data lives only on the device. Uninstalling the app or clearing its storage deletes it; export a backup first.
- Interface is in English only.

## Before publishing on Google Play

Create a signed release build, test on several devices (including Android 7 and the newest version), fill in the Data safety form (no data collected or shared; data stays on device), write a privacy policy that matches the "Data and privacy" section above, and add store screenshots.

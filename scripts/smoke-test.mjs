// End-to-end smoke test in a phone-sized Chrome window.
// Usage: npm run build && npx vite preview --port 4173 &
//        node scripts/smoke-test.mjs [url] [screenshotDir]
import { chromium } from 'playwright-core'
import fs from 'node:fs'

const URL = process.argv[2] ?? 'http://localhost:4173/'
const SHOTS = process.argv[3] ?? ''
const CHROME = process.env.CHROME ?? '/usr/bin/google-chrome'
const results = []
const errors = []
const ok = (name, cond, extra = '') => {
  results.push({ name, pass: !!cond })
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`)
}

const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] })
const ctx = await browser.newContext({ viewport: { width: 393, height: 851 }, deviceScaleFactor: 2.75, isMobile: true, hasTouch: true, acceptDownloads: true, locale: 'en-GB', colorScheme: 'light' })
const page = await ctx.newPage()
await page.clock.install({ time: new Date(2026, 11, 16, 8, 30) })
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
page.on('pageerror', (e) => errors.push(e.message))
page.setDefaultTimeout(8000)
const external = []
ctx.on('request', (r) => !r.url().startsWith(new globalThis.URL(URL).origin) && !r.url().startsWith('data:') && !r.url().startsWith('blob:') && external.push(r.url()))
process.on('uncaughtException', async (e) => {
  console.error('ERROR', e.message)
  await page.screenshot({ path: '/tmp/smoke-fail.png' }).catch(() => {})
  console.error('URL', page.url())
  process.exit(2)
})

const shot = async (name) => {
  if (!SHOTS) return
  fs.mkdirSync(SHOTS, { recursive: true })
  await page.locator('.pointer-events-auto.anim-pop').first().waitFor({ state: 'detached', timeout: 5000 }).catch(() => {})
  await page.waitForTimeout(400)
  await page.screenshot({ path: `${SHOTS}/${name}.png` })
}
const STORES = ['journal', 'moods', 'solitude', 'breathing', 'thoughts', 'intentions', 'drafts']
const data = async () => {
  await page.waitForTimeout(300)
  return page.evaluate(
    (names) =>
      new Promise((res) => {
        const r = indexedDB.open('alone-space')
        r.onsuccess = () => {
          const db = r.result
          const tx = db.transaction(names)
          const out = {}
          let n = 0
          for (const s of names) {
            const g = tx.objectStore(s).getAll()
            g.onsuccess = () => {
              out[s] = g.result
              if (++n === names.length) {
                db.close()
                res(out)
              }
            }
          }
        }
      }),
    STORES,
  )
}
const go = async (hash) => {
  await page.evaluate((h) => (location.hash = h), hash)
  await page.waitForTimeout(350)
}
const btn = (name) => page.getByRole('button', { name, exact: true }).first()
const text = (t) => page.getByText(t, { exact: false }).first()
const seen = (t, timeout = 3000) => text(t).waitFor({ state: 'visible', timeout }).then(() => true, () => false)
const confirm = async (label) => {
  await page.getByRole('alertdialog').getByRole('button', { name: label, exact: true }).click()
  await page.waitForTimeout(300)
}
const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
const forward = async (ms) => {
  await page.clock.fastForward(ms)
  await page.waitForTimeout(1300)
}

// ---------- onboarding ----------
await page.goto(URL)
await page.waitForLoadState('networkidle')
ok('onboarding: welcome', await seen('Welcome to Alone Space'))
await shot('01-welcome')
await btn('Continue').click()
ok('onboarding: privacy', await seen('Your thoughts stay yours'))
ok('onboarding: says data is local and not encrypted', await seen('not the same as encryption'))
await shot('02-privacy')
await btn('Continue').click()
ok('onboarding: personalise', await seen('Make this space your own'))
await page.getByRole('radio', { name: 'Light' }).click()
await page.getByRole('button', { name: '15 min' }).click()
await shot('03-make-it-yours')
await btn('Enter Alone Space').click()
ok('home: greeting', await seen('Good morning.'))
ok('home: quote', (await page.locator('blockquote').count()) === 1)
ok('home: default duration from onboarding', await seen('15 min of quiet time'))
ok('home: empty today summary', await seen('Nothing recorded yet today'))

// ---------- mood check-in ----------
await page.getByRole('listitem').filter({ hasText: 'Peaceful' }).first().click()
ok('mood: preselected from home', (await page.getByRole('radio', { name: 'Peaceful' }).getAttribute('aria-checked')) === 'true')
await page.getByRole('radio', { name: '4: Good' }).click()
await btn('Sleep').click()
await btn('Personal time').click()
await page.getByPlaceholder('Anything you want').fill('Slow morning, tea by the window.')
await shot('05-check-in')
await btn('Save check-in').click()
ok('mood: saved toast', await seen('Check-in saved'))
let d = await data()
ok('mood: stored with energy and influences', d.moods.length === 1 && d.moods[0].energy === 4 && d.moods[0].influences.join() === 'sleep,personal_time')
ok('home: shows today check-in', await seen('Checked in at'))

// ---------- journal ----------
await btn('Journal').click().catch(() => page.getByRole('link', { name: 'Journal' }).click())
await page.getByRole('link', { name: 'Journal' }).click()
ok('journal: empty state', await seen('No journal entries yet.'))
await btn('Write your first entry').click()
await btn('Need a prompt? Optional').click()
await btn('What gave me peace today?').click()
await page.getByLabel('Title').fill('A quiet start')
await page.getByLabel('Your thoughts').fill('The house was still. I made tea and watched the light change on the wall. Nobody needed anything from me for a while.')
await page.waitForTimeout(900)
d = await data()
ok('journal: draft autosaved', d.drafts.some((x) => x.id === 'new' && x.title === 'A quiet start'))
await btn('Back. Your draft is kept.').click()
ok('journal: draft card in list', await seen('Unsaved draft'))
await text('Continue writing').click()
ok('journal: draft restored', (await page.getByLabel('Title').inputValue()) === 'A quiet start')
await btn('+ Add mood or tags').click()
await page.getByRole('radio', { name: 'Content' }).click()
await page.getByLabel('Add a tag').fill('morning')
await page.keyboard.press('Enter')
await page.getByLabel('Add a tag').fill('tea')
await page.keyboard.press('Enter')
await shot('06-journal-editor')
await btn('Save').click()
ok('journal: entry view', await seen('The house was still.'))
await btn('Add to favorites').click()
await shot('07-journal-entry')
d = await data()
ok('journal: stored, favorite, draft gone', d.journal.length === 1 && d.journal[0].favorite && d.journal[0].tags.join() === 'morning,tea' && d.journal[0].prompt === 'What gave me peace today?' && !d.drafts.length)
// second entry, written yesterday is not possible; write another today
await go('/journal/new')
await page.getByLabel('Your thoughts').fill('Work was loud today and my head feels crowded.')
await btn('+ Add mood or tags').click()
await page.getByRole('radio', { name: 'Overwhelmed' }).click()
await btn('Save').click()
await page.waitForTimeout(300)
await go('/journal')
ok('journal: two entries listed', await seen('2 entries'))
await page.getByLabel('Search journal').fill('tea wall')
await page.waitForTimeout(300)
const srch = [await page.getByText('A quiet start').count(), await page.getByText('Work was loud').count()]
ok('journal: search finds by words', srch[0] === 1 && srch[1] === 0, JSON.stringify(srch))
await page.getByLabel('Search journal').fill('zzz')
ok('journal: no-results state', await seen('Nothing matches'))
await btn('Clear search and filters').click()
await page.getByRole('button', { name: /^Filters/ }).click()
await page.getByRole('dialog').getByRole('button', { name: 'Overwhelmed' }).click()
await page.getByRole('dialog').getByRole('button', { name: /^Show/ }).click()
ok('journal: mood filter', (await page.getByText('Work was loud').count()) === 1 && (await page.getByText('A quiet start').count()) === 0)
await btn('Clear all').click()
await page.getByRole('button', { name: /^Filters/ }).click()
await page.getByRole('dialog').getByRole('button', { name: 'Favorites only' }).click()
await page.getByRole('dialog').getByRole('button', { name: /^Show/ }).click()
ok('journal: favorites filter', (await page.getByText('A quiet start').count()) === 1 && (await page.getByText('Work was loud').count()) === 0)
await btn('Clear all').click()
await shot('08-journal-list')
await text('Work was loud').click()
await btn('Delete').click()
await confirm('Delete')
ok('journal: delete needs confirmation and offers undo', await seen('Entry deleted'))
await page.getByRole('button', { name: 'Undo' }).click()
await page.waitForTimeout(300)
d = await data()
ok('journal: undo restores', d.journal.length === 2)

// ---------- persistence ----------
await page.reload()
await page.waitForLoadState('networkidle')
await go('/journal')
ok('persistence: entries after restart', (await page.getByText('A quiet start').count()) === 1)

// ---------- solitude session ----------
await go('/solitude')
await page.getByRole('radio', { name: /Deep Thinking/ }).click()
await page.getByRole('button', { name: '5 min', exact: true }).click()
await page.getByRole('combobox').selectOption('rain')
await page.getByRole('switch', { name: /Breathing guidance/ }).click()
await shot('09-session-setup')
await btn('Begin session').click()
ok('session: running screen', await seen('remaining', 2000) || await seen('Breathe', 2000))
await page.waitForTimeout(1500)
const p1 = await page.getByRole('img', { name: /remaining/ }).getAttribute('aria-label')
await shot('10-session-running')
await btn('Pause').click()
await forward(60_000)
const p2 = await page.getByRole('img', { name: /remaining/ }).getAttribute('aria-label')
ok('session: pause stops the countdown', p1 && p2 && p2.startsWith('4:5'), `${p1} -> ${p2}`)
await shot('11-session-paused')
await btn('Resume').click()
await btn('Minimise. The session keeps running.').click()
ok('session: home shows running session', await seen('Return to your space'))
// "Background" for longer than the session: wall-clock timer finishes it.
await forward(5 * 60_000)
ok('session: completes while away', await seen('Your session is complete', 5000))
await shot('12-session-complete')
await btn('Add a short reflection').click()
await page.getByRole('textbox').fill('My thoughts slowed down after a few minutes.')
await page.getByRole('radio', { name: 'Peaceful' }).click()
await shot('13-reflection')
await btn('Save').click()
d = await data()
ok('session: saved with reflection', d.solitude.length === 1 && d.solitude[0].completed && d.solitude[0].actualSec === 300 && d.solitude[0].category === 'thinking' && d.solitude[0].reflectionMood === 'peaceful')
// Enter My Space, end early
await btn('Enter My Space').click().catch(() => {})
await page.getByRole('button', { name: /Enter My Space/ }).click().catch(() => {})
await page.waitForTimeout(300)
await forward(4 * 60_000)
await btn('End session').click()
await btn('End and save').click()
ok('session: ended early screen', await seen('Session ended'))
await btn('Return to my space').click()
d = await data()
ok('session: early end saved with real time', d.solitude.length === 2 && d.solitude.some((s) => !s.completed && s.actualSec >= 239 && s.actualSec <= 242))
ok('home: today summary from real data', await seen('of solitude'))
await shot('04-home')

// ---------- breathing ----------
await go('/breathing')
await page.getByRole('radio', { name: /Longer out-breath/ }).click()
await page.getByRole('button', { name: '1 min', exact: true }).click()
await shot('14-breathing-setup')
await btn('Begin').click()
ok('breathing: breathe in', await seen('Breathe in'))
await page.waitForTimeout(500)
await forward(4500)
ok('breathing: breathe out', await seen('Breathe out'))
await shot('15-breathing')
await forward(60_000)
ok('breathing: completes', await seen('Well done'))
await btn('Return to my space').click()
d = await data()
ok('breathing: saved', d.breathing.length === 1 && d.breathing[0].completed && d.breathing[0].actualSec === 60)

// ---------- sounds ----------
await go('/sounds')
await page.getByRole('button', { name: /Gentle Rain\. Tap to play/ }).click()
await page.waitForTimeout(800)
ok('sounds: rain playing', (await page.getByRole('button', { name: /Gentle Rain\. Playing/ }).count()) === 1)
await page.getByRole('button', { name: '30 min', exact: true }).click()
ok('sounds: sleep timer', await seen('Fading out in'))
await shot('16-sounds')
await go('/')
ok('sounds: mini player on home', (await page.getByRole('button', { name: 'Stop sound' }).count()) === 1)
await btn('Stop sound').click()
await page.waitForTimeout(300)
ok('sounds: stopped', (await page.getByRole('button', { name: 'Stop sound' }).count()) === 0)

// ---------- thought parking lot ----------
await go('/thoughts')
ok('thoughts: empty state', await seen('Nothing parked right now'))
await page.getByLabel('New thought').fill('Renew passport before March')
await page.getByRole('button', { name: 'Things to Remember' }).first().click()
await btn('Park it').click()
await page.waitForTimeout(400)
await page.getByLabel('New thought').fill('Maybe I need more evenings without plans')
await page.getByRole('button', { name: 'Personal Matters' }).first().click()
await btn('Park it').click()
await page.waitForTimeout(400)
await page.getByLabel('New thought').fill('Worried about the presentation')
await btn('Park it').click()
await page.waitForTimeout(400)
await shot('17-thoughts')
await text('Renew passport').click()
await btn('Mark as resolved').click()
await text('Worried about the presentation').click()
await btn('Archive').click()
await text('Maybe I need more evenings').click()
await btn('Move into journal').click()
ok('thoughts: moved into journal editor', (await page.getByLabel('Your thoughts').inputValue()).includes('more evenings'))
await btn('Save').click()
d = await data()
ok('thoughts: statuses saved', d.thoughts.filter((t) => t.status === 'resolved').length === 1 && d.thoughts.filter((t) => t.status === 'archived').length === 2 && d.journal.length === 3)

// ---------- intentions ----------
await go('/intentions')
ok('intentions: empty state', await seen('No intentions yet'))
await btn('Add an intention').click()
await btn('Enjoy quiet mornings').click()
await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click()
await btn('New intention').click()
await page.getByRole('textbox', { name: 'Intention' }).fill('Read one chapter alone')
await page.getByRole('dialog').getByRole('tab', { name: 'Just once' }).click()
await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click()
await page.getByRole('checkbox', { name: 'Done today: Enjoy quiet mornings' }).click()
await btn('Options for Enjoy quiet mornings').click()
await btn('Make today’s focus').click()
await shot('18-intentions')
d = await data()
ok('intentions: completion stored', d.intentions.find((i) => i.title === 'Enjoy quiet mornings')?.completions.length === 1)
await go('/')
ok('home: today intention', await seen("Today's intention"))

// ---------- insights ----------
await page.getByRole('link', { name: 'Insights' }).click()
ok('insights: solitude minutes', await seen('in solitude this week'))
ok('insights: top mood', await seen('Peaceful was your most frequently recorded mood'))
ok('insights: journal count', await seen('You wrote 3 journal entries this week'))
await shot('19-insights')
await page.getByRole('tab', { name: 'Month' }).click()
ok('insights: month view', await seen('this month'))
await page.getByRole('tab', { name: 'History' }).click()
ok('insights: history lists sessions', (await page.getByText('Deep Thinking').count()) >= 1)
await page.getByRole('button', { name: 'Moods', exact: true }).click()
ok('insights: history filter', (await page.getByText('Deep Thinking').count()) === 0)
await btn('All').click()
await shot('20-history')
await page.getByRole('button', { name: 'Previous month' }).click()
ok('insights: previous month empty', await seen('Nothing recorded in this period'))

// ---------- settings ----------
await page.getByRole('link', { name: 'Settings' }).click()
await page.getByRole('radio', { name: 'Dark' }).click()
ok('settings: dark theme', await page.evaluate(() => document.documentElement.classList.contains('dark')))
await shot('22-settings-dark')
await go('/')
await shot('23-home-dark')
await go('/journal')
await shot('24-journal-dark')
await go('/settings')
await page.getByRole('radio', { name: 'Sepia' }).click()
ok('settings: sepia theme', await page.evaluate(() => document.documentElement.classList.contains('theme-sepia') && !document.documentElement.classList.contains('dark')))
await go('/journal/' + (await data()).journal.find((j) => j.title === 'A quiet start').id)
await shot('25-entry-sepia')
await go('/settings')
await page.getByRole('tab', { name: 'Large', exact: true }).click()
ok('settings: text size', await page.evaluate(() => document.documentElement.classList.contains('fs-large')))
await page.getByRole('switch', { name: /Reduce motion/ }).click()
ok('settings: reduced motion', await page.evaluate(() => document.documentElement.classList.contains('reduce-motion')))
await page.reload()
await page.waitForLoadState('networkidle')
ok('settings: persist after restart', await page.evaluate(() => ['theme-sepia', 'fs-large', 'reduce-motion'].every((c) => document.documentElement.classList.contains(c))))
await page.getByRole('tab', { name: 'Default', exact: true }).click()
await page.getByRole('switch', { name: /Reduce motion/ }).click()
await page.getByRole('radio', { name: 'Light' }).click()
await shot('21-settings')

// export
const [dl] = await Promise.all([page.waitForEvent('download'), btn('Export backup').click()])
const backupPath = '/tmp/alone-space-backup.json'
await dl.saveAs(backupPath)
const backup = JSON.parse(fs.readFileSync(backupPath, 'utf8'))
ok('backup: export has all data', backup.app === 'alone-space' && backup.data.journal.length === 3 && backup.data.moods.length === 1 && backup.data.solitude.length === 2 && backup.data.intentions.length === 2, dl.suggestedFilename())

// clear all
await btn('Clear all data').click()
await confirm('Continue')
await confirm('Delete everything')
ok('clear: needs two confirmations, then clears', await seen('All data has been cleared'))
d = await data()
ok('clear: database empty', STORES.every((s) => d[s].length === 0))
ok('clear: onboarding shown again', await seen('Welcome to Alone Space'))
await btn('Skip').click()

// import
await go('/settings')
fs.writeFileSync('/tmp/bad.json', '{"app":"something-else"}')
await page.locator('input[type=file]').setInputFiles('/tmp/bad.json')
ok('import: rejects other files', await seen('not an Alone Space backup'))
await page.locator('input[type=file]').setInputFiles(backupPath)
ok('import: preview counts', await seen('Journal entries'))
await btn('Merge with current data').click()
await page.waitForTimeout(400)
d = await data()
ok('import: data restored', d.journal.length === 3 && d.moods.length === 1 && d.solitude.length === 2 && d.thoughts.length === 3 && d.intentions.length === 2 && d.breathing.length === 1)
await go('/settings/privacy')
ok('privacy page', await seen('not the same as encryption'))
await shot('26-privacy')

// ---------- small screens ----------
for (const w of [320, 412, 768]) {
  await page.setViewportSize({ width: w, height: 760 })
  let worst = 0
  for (const h of ['/', '/journal', '/insights', '/settings', '/solitude', '/thoughts', '/intentions', '/mood', '/sounds', '/breathing']) {
    await go(h)
    const o = await overflow()
    if (o > 0) console.log('  overflow', w, h, o)
    worst = Math.max(worst, o)
  }
  ok(`layout: no horizontal overflow at ${w}px`, worst <= 0, `overflow ${worst}`)
}
await page.setViewportSize({ width: 393, height: 851 })
await go('/mood')
await shot('27-mood-summary')

ok('no external requests', external.length === 0, external.slice(0, 3).join(', '))
ok('no console errors', errors.length === 0, errors.slice(0, 3).join(' | '))
const failed = results.filter((r) => !r.pass)
console.log(`\n${results.length - failed.length}/${results.length} checks passed`)
await browser.close()
process.exit(failed.length ? 1 : 0)

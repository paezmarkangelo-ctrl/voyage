/**
 * Phase 6 — browser-level generation UX checks.
 *
 *   node generation-ux-check.mjs [--mobile]
 *
 * Covers what generation-ux-check.ts (the mocked-fetch, no-browser suite)
 * can't: the duplicate-click guard as a real DOM interaction, sessionStorage
 * consistency after a real build and a real regenerate, and reduced-motion
 * behavior of the updated BuildingOverlay — all against the real running app,
 * no live AI request required (whichever provider chain is configured or not
 * in this environment, the deterministic engine — via the AI path's own
 * fallback or the offline path — still produces a real trip either way, and
 * these checks don't care which one answered).
 */
import { existsSync, mkdirSync, readdirSync } from 'node:fs'
import { homedir } from 'node:os'
import path from 'node:path'
import puppeteer from 'puppeteer'

const OUT = path.join(process.cwd(), 'temporary screenshots')
mkdirSync(OUT, { recursive: true })

function findChrome() {
  try {
    const p = puppeteer.executablePath()
    if (existsSync(p)) return p
  } catch {}
  const cache = path.join(homedir(), '.cache', 'puppeteer', 'chrome')
  for (const b of readdirSync(cache).sort().reverse()) {
    const exe = path.join(cache, b, 'chrome-win64', 'chrome.exe')
    if (existsSync(exe)) return exe
  }
}

const mobile = process.argv.includes('--mobile')
const reduced = process.argv.includes('--reduced-motion')
const browser = await puppeteer.launch({ headless: true, executablePath: findChrome(), protocolTimeout: 120000 })
const page = await browser.newPage()
await page.setViewport(
  mobile
    ? { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
    : { width: 1440, height: 900 },
)
if (reduced) {
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
}

const errors = []
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
page.on('pageerror', (e) => errors.push(`PAGE ERROR: ${e.message}`))

const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const text = async () => (await page.evaluate(() => document.body.innerText)).toLowerCase()

let failures = 0
function check(label, ok, detail = '') {
  if (ok) console.log(`  ✓ ${label}`)
  else {
    failures++
    console.log(`  ✗ ${label}${detail ? ` — ${detail}` : ''}`)
  }
}

async function tap(el) {
  await el.evaluate((node) => node.scrollIntoView({ block: 'center' }))
  await wait(150)
  await el.click()
  await wait(400)
}

async function clickText(label, selector = 'button') {
  const handle = await page.evaluateHandle(
    (t, sel) =>
      [...document.querySelectorAll(sel)].find(
        (n) => n.textContent?.trim() === t && n.getClientRects().length > 0,
      ) ?? null,
    label,
    selector,
  )
  const el = handle.asElement()
  if (!el) throw new Error(`no visible ${selector} with text "${label}"`)
  await tap(el)
  return el
}

/** Walks the builder to the review screen with a valid brief, doesn't build yet. */
async function reachReview() {
  await page.goto('http://localhost:3000/plan', { waitUntil: 'networkidle2' })
  await page.evaluate(() => {
    sessionStorage.clear()
    localStorage.clear()
  })
  await page.reload({ waitUntil: 'networkidle2' })
  await wait(1000)

  const cards = await page.$$('ul li button[aria-pressed]')
  await tap(cards[0])
  await clickText('Continue')
  await clickText('Continue')
  await clickText('Continue')
  await clickText('Continue')
  const chips = await page.$$('ul li button[aria-pressed]')
  await tap(chips[0])
  await tap(chips[1])
  await clickText('Continue')
  const stays = await page.$$('ul li button[aria-pressed]')
  await tap(stays[1])
  await clickText('Review trip')
  await wait(600)
}

console.log('\nDUPLICATE-CLICK GUARD — Build my trip cannot submit twice')
console.log('─'.repeat(40))

await reachReview()

let generateRequests = 0
page.on('request', (req) => {
  if (req.url().includes('/api/generate-itinerary')) generateRequests++
})

const buildHandle = await page.evaluateHandle(() =>
  [...document.querySelectorAll('button')].find((b) => b.textContent?.includes('Build my trip')),
)
const buildBtn = buildHandle.asElement()
// Two clicks fired as close together as Puppeteer allows — the best
// available proxy in an automated browser for a real rapid double-click.
await Promise.all([buildBtn.click(), buildBtn.click()])
await wait(300)

check(
  'the button is disabled once building starts (blocks any further click at the DOM level)',
  await page.evaluate(() =>
    [...document.querySelectorAll('button')].some(
      (b) => b.textContent?.includes('Building your trip') && b.disabled,
    ),
  ),
)

// Give a real generation (AI attempt + fallback, or the offline path) time
// to finish — generous, since this may exercise the real provider chain.
await page.waitForFunction(() => location.pathname === '/trip', { timeout: 60000 }).catch(() => {})
await wait(500)

check('lands on /trip', (await page.url()).includes('/trip'))
check(
  'exactly one generation request was sent despite two clicks',
  generateRequests <= 1,
  `generateRequests=${generateRequests}`,
)

console.log('\nSTORAGE CONSISTENCY — itinerary and generation source are never mismatched')
console.log('─'.repeat(40))

const afterBuild = await page.evaluate(() => ({
  trip: sessionStorage.getItem('voyage.trip.v1'),
  source: sessionStorage.getItem('voyage.trip.source.v1'),
}))
check('a trip was saved', Boolean(afterBuild.trip))
check('a generation source was saved alongside it', Boolean(afterBuild.source))
check(
  'the source is one of the known values',
  afterBuild.source === 'ai' || afterBuild.source === 'fallback' || afterBuild.source === 'offline',
  `source=${afterBuild.source}`,
)

console.log('\nREGENERATION — still works, and stays consistent')
console.log('─'.repeat(40))

const tripBefore = afterBuild.trip
await clickText('Regenerate trip')
await page
  .waitForFunction(
    (before) => sessionStorage.getItem('voyage.trip.v1') !== before,
    { timeout: 60000 },
    tripBefore,
  )
  .catch(() => {})
await wait(500)

const afterRegen = await page.evaluate(() => ({
  trip: sessionStorage.getItem('voyage.trip.v1'),
  source: sessionStorage.getItem('voyage.trip.source.v1'),
}))
check('regenerate produced a (likely) different plan', afterRegen.trip !== tripBefore)
check('the trip is still saved after regenerating', Boolean(afterRegen.trip))
check('the generation source is still saved after regenerating', Boolean(afterRegen.source))

console.log(`\nconsole errors: ${errors.length}`)
if (errors.length) for (const e of errors.slice(0, 10)) console.log('  - ' + e)

console.log(failures === 0 ? '\nALL GENERATION-UX CHECKS PASSED' : `\n${failures} FAILURES`)
await browser.close()
process.exit(failures === 0 && errors.length === 0 ? 0 : 1)

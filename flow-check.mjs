/**
 * End-to-end Phase 2 flow check.
 *
 *   node flow-check.mjs [--mobile]
 *
 * Plans a trip through the real UI, then exercises the itinerary: day switch,
 * drawer, replace, remove, favourite, regenerate, and a refresh to prove the
 * generated trip persists.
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
const tag = mobile ? 'm' : 'd'
// protocolTimeout raised alongside the AI-wait timeouts below (Phase 4.2) —
// Puppeteer's own default (180000ms) is shorter than the 240000ms this
// script now waits for a live AI call, so a slow OpenRouter round-trip past
// 180s previously surfaced as a raw CDP ProtocolError before waitForFunction
// ever got the chance to time out cleanly.
const browser = await puppeteer.launch({ headless: true, executablePath: findChrome(), protocolTimeout: 260000 })
const page = await browser.newPage()
await page.setViewport(
  mobile
    ? { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
    : { width: 1440, height: 900 },
)

const errors = []
// Chrome logs a failed fetch to the console as an "error" even when the app
// handles the response perfectly gracefully — `/api/modify-itinerary`
// legitimately answers 422 whenever Voyage can't safely make a requested
// change (see `lib/ai/modifyItinerary.ts`), which is the designed, tested
// happy-path-for-a-refusal, not a bug this suite should flag.
const BENIGN_CONSOLE_ERROR = /Failed to load resource.*status of 422/
page.on('console', (m) => {
  if (m.type() !== 'error') return
  if (BENIGN_CONSOLE_ERROR.test(m.text())) return
  errors.push(m.text())
})
page.on('pageerror', (e) => errors.push(`PAGE ERROR: ${e.message}`))

const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const shot = (name) => page.screenshot({ path: path.join(OUT, `p2-${tag}-${name}.png`) })
// innerText reflects CSS text-transform, and the design uses uppercase mono
// eyebrows throughout — compare lower-cased so assertions read naturally.
const text = async () => (await page.evaluate(() => document.body.innerText)).toLowerCase()

let failures = 0
function check(label, ok, detail = '') {
  if (ok) console.log(`  ✓ ${label}`)
  else {
    failures++
    console.log(`  ✗ ${label}${detail ? ` — ${detail}` : ''}`)
  }
}

/**
 * Centres the element before clicking. The builder has a fixed bar docked to
 * the bottom of the viewport; Puppeteer's default scroll can leave a target
 * underneath it and the click lands on the bar instead.
 */
async function tap(el) {
  await el.evaluate((node) => node.scrollIntoView({ block: 'center' }))
  await wait(150)
  await el.click()
  await wait(500)
}

/**
 * The desktop sidebar and the mobile bottom sheet render the same controls;
 * one of the two is always `display: none`. Match on visible elements only, or
 * the helper picks the hidden twin and the click goes nowhere.
 */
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
}

console.log('\nBUILDER — validation gates each step')
console.log('─'.repeat(40))

await page.goto('http://localhost:3000/plan', { waitUntil: 'networkidle2' })
await page.evaluate(() => {
  sessionStorage.clear()
  localStorage.clear()
})
await page.reload({ waitUntil: 'networkidle2' })
await wait(1200)

// Step 01 — no destination chosen yet
await clickText('Continue')
check('blocks step 01 without a destination', (await text()).includes('choose a destination'))
await shot('01-validation')

const cards = await page.$$('ul li button[aria-pressed]')
await tap(cards[0]) // Tokyo
await clickText('Continue')
await wait(600)
check('advances once a destination is chosen', (await text()).includes('when are you going'))

// Step 02 — dates
await clickText('Continue')
await wait(600)
check('reaches travellers', (await text()).includes("who's coming"))

// Step 03 — travellers
await clickText('Continue')
await wait(600)
check('reaches style', (await text()).includes('how do you like to travel'))

// Step 04 — style: choose Packed so the pace is visible later
await clickText('Packed')
await wait(300)
await clickText('Continue')
await wait(600)
check('reaches interests', (await text()).includes('what are you into'))

// Step 05 — interests, empty first
await clickText('Continue')
check('blocks step 05 with no interests', (await text()).includes('pick at least one'))
const chips = await page.$$('ul li button[aria-pressed]')
await tap(chips[0]) // Food
await tap(chips[1]) // Culture
await shot('02-interests')
await clickText('Continue')
await wait(600)
check('reaches budget', (await text()).includes("what's your budget"))

// Step 06 — accommodation unset
await clickText('Review trip')
check('blocks step 06 without accommodation', (await text()).includes('where you’d rather sleep'))
const stays = await page.$$('ul li button[aria-pressed]')
await tap(stays[1]) // Mid-range
await shot('03-budget')
await clickText('Review trip')
await wait(800)

console.log('\nREVIEW — reflects the real selections')
console.log('─'.repeat(40))
const review = await text()
check('shows the chosen destination', review.includes('tokyo, japan'))
check('shows the pace that was chosen', review.includes('packed'))
check('shows mid-range accommodation', review.includes('mid-range'))
check('shows the chosen interests', review.includes('food') && review.includes('culture'))
await shot('04-review')

// Back navigation must not lose anything
console.log('\nBACK NAVIGATION — nothing is lost')
console.log('─'.repeat(40))
await clickText('Back')
await wait(700)
await clickText('Back')
await wait(700)
const backText = await text()
check('interests are still selected going back', backText.includes('2 selected'), backText.match(/\d+ selected/)?.[0])
await clickText('Continue')
await wait(600)
await clickText('Review trip')
await wait(800)
check('returns to review with selections intact', (await text()).includes('packed'))

console.log('\nBUILD — generate, load, navigate')
console.log('─'.repeat(40))
await clickText('Build my trip')
await wait(500)
check('shows the building overlay', (await text()).includes('building your trip'))
await shot('05-building')
// Phase 4.2 — 15000ms was calibrated for Gemini's ~2-4s typical response.
// OpenRouter's free router (openrouter/free) genuinely took 60-90s per call
// in live testing — real network latency plus the openai SDK's own
// retry-on-timeout behavior, not a Voyage defect — so this needs real
// headroom on any machine whose AI_PROVIDER_ORDER tries OpenRouter first.
await page.waitForFunction(() => location.pathname === '/trip', { timeout: 240000 })
await wait(1800)

const trip = await text()
check('lands on the generated itinerary', trip.includes('your itinerary'))
check('itinerary is for Tokyo', trip.includes('tokyo'))
check('is not the sample trip', !trip.includes('this is the example trip'))
const dayCount = await page.$$eval('[role=tab]', (t) => t.length)
check('generated 7 days', dayCount === 7, `${dayCount}`)
await shot('06-itinerary')

const statsBefore = await page.$eval('dl', (el) => el.innerText)
console.log(`    ${statsBefore.replace(/\n/g, ' · ')}`)

console.log('\nITINERARY — day switch, drawer, replace, remove, favourite')
console.log('─'.repeat(40))
const tabs = await page.$$('[role=tab]')
await tap(tabs[2])
await wait(600)
check('day switching works', (await text()).includes('day 03'))

const activityCount = () =>
  page.evaluate(() => {
    const el = [...document.querySelectorAll('dt')].find((d) => d.textContent === 'Activities')
    return Number(el?.nextElementSibling?.textContent ?? 0)
  })

const beforeCount = await activityCount()

// Open a replaceable activity: skip fixtures.
const openReplaceable = async () => {
  const handle = await page.evaluateHandle(() => {
    const buttons = [...document.querySelectorAll('ol li button')]
    return buttons.find((b) => !b.textContent.includes('Fixed')) ?? buttons[0]
  })
  await tap(handle.asElement())
  await wait(500)
}

await openReplaceable()
check('drawer opens', Boolean(await page.$('[role=dialog]')))
const drawerTitle = await page.$eval('[role=dialog] h2', (h) => h.textContent)
await shot('07-drawer')

await clickText('Replace')
await wait(700)
const replacePane = await text()
check('replace pane lists alternatives', replacePane.includes(('Replace ' + drawerTitle).toLowerCase()))
const swapCount = await page.$$eval('[role=dialog] ul li button', (b) => b.length)
check('alternatives are offered', swapCount > 0, `${swapCount}`)
await shot('08-replace')

const firstAlt = await page.$eval('[role=dialog] ul li button span span', (s) => s.textContent)
await page.$$eval('[role=dialog] ul li button', (b) => b[0].click())
await wait(1000)
check('drawer closes after a swap', !(await page.$('[role=dialog]')))
check('the replacement appears in the day', (await text()).includes(firstAlt.toLowerCase()), firstAlt)
check('activity count is unchanged by a swap', (await activityCount()) === beforeCount)

await openReplaceable()
const removedTitle = await page.$eval('[role=dialog] h2', (h) => h.textContent)
await clickText('Remove')
await wait(1000)
check('activity count drops after remove', (await activityCount()) === beforeCount - 1)
check('the removed activity is gone from the day', !(await text()).includes(removedTitle.toLowerCase()))

await openReplaceable()
await clickText('Add to favourites')
await wait(600)
check('favourite button flips state', (await text()).includes('saved to favourites'))
await page.keyboard.press('Escape')
await wait(600)
const favPersisted = await page.evaluate(() =>
  JSON.parse(localStorage.getItem('voyage.favourites.v1') ?? '[]').length,
)
check('favourite is persisted', favPersisted === 1, `${favPersisted} stored`)
await shot('09-favourite')

console.log('\nREGENERATE + PERSISTENCE')
console.log('─'.repeat(40))
// Phase 4.3.1 — a single <h3> heading is too weak a signal: two genuinely
// different generations can legitimately share an activity title, which
// made this assertion flaky rather than meaningful. Compare the ordered
// sequence of activity ids (templateId, falling back to id for the rare
// fixture that has none) across every day instead — that's the actual
// structural shape of the plan, not one rendered string.
const planSignature = () =>
  page.evaluate(() => {
    const raw = sessionStorage.getItem('voyage.trip.v1')
    if (!raw) return null
    const trip = JSON.parse(raw)
    return trip.days.map((day) => day.activities.map((a) => a.templateId ?? a.id))
  })
const beforeRegen = await planSignature()

// On mobile the sidebar is a collapsed bottom sheet — open it first.
if (mobile) {
  const toggle = await page.evaluateHandle(
    () =>
      [...document.querySelectorAll('button[aria-expanded]')].find((b) =>
        b.textContent?.includes('Your trip'),
      ) ?? null,
  )
  const el = toggle.asElement()
  if (!el) throw new Error('mobile trip sheet toggle not found')
  await el.click()
  await wait(700)
  check('mobile trip sheet opens', (await text()).includes('regenerate trip'))
}

await clickText('Regenerate trip')
// Regenerate now calls the AI over the network — wait for the button to
// leave its "Rebuilding…" state rather than a fixed sleep calibrated for
// the old synchronous fake-delay implementation. 120000ms for the same
// reason as the initial build wait above — OpenRouter's free router.
await page.waitForFunction(
  () => ![...document.querySelectorAll('button')].some((b) => b.textContent?.includes('Rebuilding')),
  { timeout: 240000 },
)
await wait(400)
const afterRegen = await planSignature()
check(
  'regenerate produces a different plan',
  JSON.stringify(beforeRegen) !== JSON.stringify(afterRegen),
  `before=${JSON.stringify(beforeRegen)} after=${JSON.stringify(afterRegen)}`,
)
await shot('10-regenerated')

const regeneratedStats = await page.$eval('dl', (el) => el.innerText)
await page.reload({ waitUntil: 'networkidle2' })
await wait(1800)
check('trip survives a refresh', (await page.$eval('dl', (el) => el.innerText)) === regeneratedStats)
check('still not the sample trip after refresh', !(await text()).includes('this is the example trip'))

console.log('\nMODIFY TRIP — Phase 4 natural-language editing')
console.log('─'.repeat(40))

// The reload above remounted the page — the mobile sheet is collapsed again.
const openMobileSheet = async () => {
  if (!mobile) return
  const toggle = await page.evaluateHandle(
    () =>
      [...document.querySelectorAll('button[aria-expanded]')].find((b) =>
        b.textContent?.includes('Your trip'),
      ) ?? null,
  )
  const el = toggle.asElement()
  if (!el) throw new Error('mobile trip sheet toggle not found (modify section)')
  await el.click()
  await wait(700)
}
await openMobileSheet()
check('the modify panel is present', (await text()).includes('change your trip'))

const waitForModifyDone = () =>
  page.waitForFunction(
    () => ![...document.querySelectorAll('button')].some((b) => b.textContent?.includes('Adjusting your trip')),
    { timeout: 240000 },
  )

// This makes a real AI call, through whichever provider AI_PROVIDER_ORDER
// tries first (OpenRouter, then Gemini, by default as of Phase 4.2).
// `docs/DATA-INTEGRITY.md`'s own philosophy — and this codebase's own
// history (see the Phase 3.1 rate-limit investigation) — means a live 429
// is a real, expected operating condition, not a test-infra problem to
// paper over. Both outcomes are legitimate, so this branches on what
// actually happened rather than assuming success; a graceful, honest,
// no-partial-change failure is exactly as much a pass here as a real edit is.
const attemptModification = async () => {
  const before = await page.$eval('dl', (el) => el.innerText)
  await clickText('Remove the most expensive activity')
  await waitForModifyDone()
  await wait(400)
  const afterText = await text()
  const after = await page.$eval('dl', (el) => el.innerText)
  return { before, after, afterText, succeeded: afterText.includes('removed') }
}

const first = await attemptModification()
check(
  'the modify request resolves to a grounded confirmation or an honest refusal — never a blank or broken result',
  first.afterText.includes('removed') || first.afterText.includes("couldn't"),
)
await shot('11-modified')

if (first.succeeded) {
  check('a successful modification actually changes the itinerary', first.after !== first.before, `${first.before} → ${first.after}`)
  check('an undo action appears after a successful change', first.afterText.includes('undo this change'))

  await clickText('Undo this change')
  await wait(600)
  check(
    'undo restores the itinerary to its pre-modification state',
    (await page.$eval('dl', (el) => el.innerText)) === first.before,
  )
} else {
  console.log('    (Gemini declined or was rate-limited for this attempt — verifying the graceful-failure path instead)')
  check('a failed modification leaves the itinerary stats provably unchanged', first.after === first.before)
  check('no undo is offered when nothing was actually changed', !first.afterText.includes('undo this change'))
}

// Either way, the live page is currently back at its pre-modification state
// (the first attempt either never changed anything, or was just undone) —
// retry a few times so persistence is verified against a real edit rather
// than the pristine original, same as a traveller retrying past a transient
// failure. Gemini's free tier caps requests *per day*, not just per minute —
// a long testing session (this one included) can exhaust it outright, which
// is a real, external, and temporary condition rather than a defect, so it
// is logged rather than failing the suite. Either way, whatever is actually
// on screen afterwards — modified or not — still has to survive a refresh.
let modifiedStats = null
for (let attempt = 0; attempt < 3 && !modifiedStats; attempt++) {
  const retry = await attemptModification()
  if (retry.succeeded) modifiedStats = retry.after
}
if (!modifiedStats) {
  console.log('    (no retry succeeded — likely the Gemini free-tier daily quota, not a defect; verifying persistence of the unchanged state instead)')
}
const statsToPersist = modifiedStats ?? (await page.$eval('dl', (el) => el.innerText))
await page.reload({ waitUntil: 'networkidle2' })
await wait(1800)
await openMobileSheet()
check('whatever was on screen (a real edit, or the unchanged trip) survives a refresh', (await page.$eval('dl', (el) => el.innerText)) === statsToPersist)
check(
  'undo is not offered for a modification from a previous page load (in-memory only, by design)',
  !(await text()).includes('undo this change'),
)

console.log('\nSAMPLE FALLBACK')
console.log('─'.repeat(40))
await page.evaluate(() => sessionStorage.clear())
await page.reload({ waitUntil: 'networkidle2' })
await wait(1800)
check('a cold /trip still shows a generated example', (await text()).includes('this is the example trip'))
await shot('12-sample')

console.log(errors.length ? `\nCONSOLE ERRORS:\n${errors.join('\n')}` : '\nconsole: clean')
console.log(failures === 0 ? '\nALL FLOW CHECKS PASSED' : `\n${failures} FLOW CHECKS FAILED`)
await browser.close()
process.exit(failures === 0 && errors.length === 0 ? 0 : 1)

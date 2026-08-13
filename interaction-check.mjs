/**
 * Drives the real UI and captures each state. Run with the dev server up:
 *   node interaction-check.mjs [--mobile]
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
  for (const build of readdirSync(cache).sort().reverse()) {
    const exe = path.join(cache, build, 'chrome-win64', 'chrome.exe')
    if (existsSync(exe)) return exe
  }
}

const mobile = process.argv.includes('--mobile')
const tag = mobile ? 'm' : 'd'
const browser = await puppeteer.launch({ headless: true, executablePath: findChrome() })
const page = await browser.newPage()
await page.setViewport(
  mobile
    ? { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
    : { width: 1440, height: 900 },
)

const errors = []
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
page.on('pageerror', (e) => errors.push(`PAGE ERROR: ${e.message}`))

const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const shot = (name) => page.screenshot({ path: path.join(OUT, `flow-${tag}-${name}.png`) })

async function clickText(text, tag_ = '*') {
  const handle = await page.evaluateHandle(
    (t, sel) => {
      const nodes = [...document.querySelectorAll(sel)]
      return nodes.reverse().find((n) => n.textContent?.trim() === t) ?? null
    },
    text,
    tag_,
  )
  const el = handle.asElement()
  if (!el) throw new Error(`no element with text "${text}"`)
  await el.click()
  await wait(650)
}

// ---- builder -------------------------------------------------------------
await page.goto('http://localhost:3000/plan', { waitUntil: 'networkidle2' })
await wait(1200)

// select a different destination than the default
const cards = await page.$$('ul li button[aria-pressed]')
if (cards[2]) await cards[2].click()
await wait(500)
await shot('01-destination')

const steps = ['dates', 'travelers', 'style', 'interests', 'budget', 'summary']
for (const name of steps) {
  await clickText(name === 'summary' ? 'Review trip' : 'Continue', 'button')
  await wait(700)

  if (name === 'interests') {
    const chips = await page.$$('ul li button[aria-pressed]')
    for (const c of chips.slice(0, 2)) {
      await c.click()
      await wait(180)
    }
  }
  if (name === 'style') {
    // Click the label rather than setting input.value — React ignores a
    // programmatic value assignment, which would desync state from the thumb.
    await clickText('Packed', 'button')
    await wait(500)
  }
  if (name === 'budget') {
    // Phase 2 requires an accommodation tier before the step validates.
    const stays = await page.$$('ul li button[aria-pressed]')
    if (stays[1]) await stays[1].click()
    await wait(300)
  }
  await shot(`0${steps.indexOf(name) + 2}-${name}`)
}

const selected = await page.$eval('body', (b) => b.innerText.includes('Ready to build your trip?'))
console.log(`builder reached summary: ${selected}`)

// ---- itinerary -----------------------------------------------------------
await page.goto('http://localhost:3000/trip', { waitUntil: 'networkidle2' })
await wait(1200)

const dayTabs = await page.$$('[role=tab]')
await dayTabs[4].click()
await wait(900)
await shot('08-day5')
const dayTitle = await page.$eval('h3', (h) => h.textContent)
console.log(`day 5 title: ${dayTitle}`)

const firstActivity = await page.$('ol li button')
await firstActivity.click()
await wait(900)
await shot('09-drawer-open')
const drawerOpen = await page.$('[role=dialog]')
console.log(`drawer open: ${Boolean(drawerOpen)}`)

await page.keyboard.press('Escape')
await wait(700)
console.log(`drawer closed on Escape: ${!(await page.$('[role=dialog]'))}`)
await shot('10-drawer-closed')

if (mobile) {
  await clickText('Your trip', 'span')
  await wait(700)
  await shot('11-mobile-sheet')
}

console.log(errors.length ? `\nCONSOLE ERRORS:\n${errors.join('\n')}` : '\nconsole: clean')
await browser.close()

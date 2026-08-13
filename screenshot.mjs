/**
 * Screenshot helper.
 *
 *   node screenshot.mjs http://localhost:3000 [label] [--mobile|--tablet] [--full]
 *
 * Saves to ./temporary screenshots/screenshot-N[-label].png (auto-incremented).
 */
import { existsSync, mkdirSync, readdirSync } from 'node:fs'
import { homedir } from 'node:os'
import path from 'node:path'
import puppeteer from 'puppeteer'

const OUT_DIR = path.join(process.cwd(), 'temporary screenshots')

/** Puppeteer's own resolution can miss a pre-seeded cache; scan it directly. */
function findChrome() {
  try {
    const p = puppeteer.executablePath()
    if (existsSync(p)) return p
  } catch {}

  const cache = path.join(homedir(), '.cache', 'puppeteer', 'chrome')
  if (!existsSync(cache)) return undefined
  const builds = readdirSync(cache).sort().reverse()
  for (const build of builds) {
    const exe = path.join(cache, build, 'chrome-win64', 'chrome.exe')
    if (existsSync(exe)) return exe
    const linux = path.join(cache, build, 'chrome-linux64', 'chrome')
    if (existsSync(linux)) return linux
  }
  return undefined
}

function nextIndex() {
  if (!existsSync(OUT_DIR)) return 1
  const nums = readdirSync(OUT_DIR)
    .map((f) => /^screenshot-(\d+)/.exec(f))
    .filter(Boolean)
    .map((m) => Number(m[1]))
  return nums.length ? Math.max(...nums) + 1 : 1
}

const args = process.argv.slice(2)
const url = args.find((a) => a.startsWith('http')) ?? 'http://localhost:3000'
const flags = args.filter((a) => a.startsWith('--'))
const label = args.find((a) => !a.startsWith('http') && !a.startsWith('--'))

const viewport = flags.includes('--mobile')
  ? { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
  : flags.includes('--tablet')
    ? { width: 834, height: 1112, deviceScaleFactor: 2 }
    : { width: 1440, height: 900, deviceScaleFactor: 1 }

mkdirSync(OUT_DIR, { recursive: true })

const browser = await puppeteer.launch({
  headless: true,
  executablePath: findChrome(),
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'],
})

const page = await browser.newPage()
await page.setViewport(viewport)

const consoleErrors = []
page.on('console', (msg) => {
  if (msg.type() === 'error') consoleErrors.push(msg.text())
})
page.on('pageerror', (err) => consoleErrors.push(`PAGE ERROR: ${err.message}`))

await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 })

// Step through the page so scroll-reveal sections actually trigger, then
// return to the top. Without this a full-page capture is mostly blank.
await page.evaluate(async () => {
  const step = Math.round(window.innerHeight * 0.6)
  for (let y = 0; y < document.body.scrollHeight; y += step) {
    window.scrollTo(0, y)
    await new Promise((r) => setTimeout(r, 140))
  }
  window.scrollTo(0, document.body.scrollHeight)
  await new Promise((r) => setTimeout(r, 400))
  window.scrollTo(0, 0)
})
await new Promise((r) => setTimeout(r, 1700))

// --at=<css selector> scrolls that element to the top of the viewport first.
const at = flags.find((f) => f.startsWith('--at='))?.slice(5)
if (at) {
  await page.evaluate((sel) => {
    const el = document.querySelector(sel)
    if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 8)
  }, at)
  await new Promise((r) => setTimeout(r, 800))
}

const file = path.join(
  OUT_DIR,
  `screenshot-${nextIndex()}${label ? `-${label}` : ''}.png`,
)
await page.screenshot({ path: file, fullPage: flags.includes('--full') })

console.log(`saved: ${file}`)
if (consoleErrors.length) {
  console.log(`\nconsole errors (${consoleErrors.length}):`)
  for (const e of consoleErrors.slice(0, 20)) console.log('  - ' + e)
} else {
  console.log('console: clean')
}

await browser.close()

/** Walks every route and in-page anchor, reporting title, h1, and errors. */
import { existsSync, readdirSync } from 'node:fs'
import { homedir } from 'node:os'
import path from 'node:path'
import puppeteer from 'puppeteer'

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

const browser = await puppeteer.launch({ headless: true, executablePath: findChrome() })
const page = await browser.newPage()
await page.setViewport({ width: 1440, height: 900 })

const errors = []
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
page.on('pageerror', (e) => errors.push(`PAGE ERROR: ${e.message}`))

const routes = ['/', '/plan', '/trip', '/trips', '/does-not-exist']
for (const route of routes) {
  const res = await page.goto(`http://localhost:3000${route}`, { waitUntil: 'networkidle2' })
  await new Promise((r) => setTimeout(r, 900))
  const h1 = await page.$eval('h1', (el) => el.textContent.trim()).catch(() => '(none)')
  console.log(`${String(res.status()).padEnd(4)} ${route.padEnd(18)} h1: ${h1}`)
}

// In-page anchors from a different route
await page.goto('http://localhost:3000/plan', { waitUntil: 'networkidle2' })
await new Promise((r) => setTimeout(r, 600))
for (const link of ['Explore', 'How it works']) {
  const el = await page.evaluateHandle(
    (t) => [...document.querySelectorAll('header a')].find((a) => a.textContent.trim() === t),
    link,
  )
  await el.asElement().click()
  await new Promise((r) => setTimeout(r, 1400))
  const y = await page.evaluate(() => Math.round(window.scrollY))
  console.log(`anchor "${link}" -> ${await page.evaluate(() => location.pathname + location.hash)} scrollY=${y}`)
  await page.goto('http://localhost:3000/plan', { waitUntil: 'networkidle2' })
  await new Promise((r) => setTimeout(r, 600))
}

console.log(errors.length ? `\nERRORS:\n${errors.join('\n')}` : '\nconsole: clean')
await browser.close()

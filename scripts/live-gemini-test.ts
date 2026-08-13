/**
 * One-off LIVE verification against the real Gemini API — Phase 3.1.
 *
 *   npx tsx scripts/live-gemini-test.ts
 *
 * Not part of `npm run check:ai` (which is deliberately network-free) and not
 * meant to be run in CI: this spends real (free-tier) Gemini quota. Requires
 * `GEMINI_API_KEY` in `.env.local`.
 *
 * Live Tests 1, 2, and 4 call the real, unmodified `generateAIItinerary()` —
 * a genuine black-box call through the exact production path. Live Test 3
 * additionally needs the *pre-fit* cost, which `generateAIItinerary()` does
 * not return (it only ever returns the finished itinerary), so that one test
 * mirrors its internal steps using the same exported, unmodified building
 * blocks (`buildCandidatePool`, `buildDayBriefs`, the prompt builders,
 * `validateAIPlan`, `resolveAIPlan`, `estimateBudget`, `fitToBudget`,
 * `finishItinerary`) plus a direct Gemini call shaped identically to the
 * private `callModel()` inside `generateAIItinerary.ts`. Nothing in
 * `lib/ai/` or `lib/itinerary/` is modified or monkey-patched.
 */
import fs from 'node:fs'
import path from 'node:path'

function loadEnvLocal() {
  const file = path.resolve(__dirname, '../.env.local')
  if (!fs.existsSync(file)) return
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eq = trimmed.indexOf('=')
    if (eq === -1) continue
    const key = trimmed.slice(0, eq).trim()
    const value = trimmed.slice(eq + 1).trim()
    if (key && !(key in process.env)) process.env[key] = value
  }
}
loadEnvLocal()

if (!process.env.GEMINI_API_KEY) {
  console.error('GEMINI_API_KEY not found in .env.local — aborting live tests.')
  process.exit(1)
}
const REAL_KEY = process.env.GEMINI_API_KEY

import { GoogleGenAI } from '@google/genai'
import { destinations } from '../lib/data/destinations'
import { interests as allInterests } from '../lib/data/preferences'
import { daysBetween } from '../lib/dates'
import { MAX_TRIP_DAYS } from '../lib/itinerary'
import { estimateBudget } from '../lib/itinerary/budgetEstimator'
import { fitToBudget } from '../lib/itinerary/budgetFitter'
import { finishItinerary } from '../lib/itinerary/generateItinerary'
import { buildCandidatePool } from '../lib/ai/candidatePool'
import { buildDayBriefs, buildRepairPrompt, buildSystemPrompt, buildUserPrompt } from '../lib/ai/itineraryPrompt'
import { AI_PLAN_JSON_SCHEMA } from '../lib/ai/itinerarySchema'
import { validateAIPlan } from '../lib/ai/validateAIPlan'
import { resolveAIPlan } from '../lib/ai/resolveAIPlan'
import { generateAIItinerary } from '../lib/ai/generateAIItinerary'
import type { AIPlan } from '../lib/ai/types'
import type { Itinerary, TripRequest } from '../lib/types'

function pick(ids: string[]) {
  return allInterests.filter((i) => ids.includes(i.id))
}

function request(overrides: Partial<TripRequest> & { destinationId: string }): TripRequest {
  const destination = destinations.find((d) => d.id === overrides.destinationId)!
  const { destinationId, ...rest } = overrides
  return {
    destination,
    startDate: '2026-09-14',
    endDate: '2026-09-20',
    travelers: { type: 'couple', adults: 2, children: 0 },
    travelStyle: 'balanced',
    interests: [],
    budget: 45000,
    accommodation: 'midrange',
    flexibleDates: false,
    ...rest,
  }
}

function tripDaysFor(req: TripRequest) {
  return Math.min(daysBetween(req.startDate, req.endDate) + 1, MAX_TRIP_DAYS)
}

function summarize(itinerary: Itinerary) {
  const counts = new Map<string, number>()
  for (const day of itinerary.days) {
    for (const a of day.activities) {
      if (a.fixed) continue
      counts.set(a.category, (counts.get(a.category) ?? 0) + 1)
    }
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([c, n]) => `${c}:${n}`).join(' ')
}

function printDays(itinerary: Itinerary) {
  for (const day of itinerary.days) {
    const acts = day.activities
      .filter((a) => !a.fixed)
      .map((a) => `${a.title} [${a.category}${a.rating !== undefined ? `, rating=${a.rating}` : ''}]`)
      .join('; ')
    console.log(`  Day ${day.day} (${day.city}): ${acts || '(no non-fixture activities)'}`)
  }
}

/** Every field that data-integrity forbids the AI from having introduced. */
function scanForFabrication(itinerary: Itinerary) {
  const problems: string[] = []
  for (const day of itinerary.days) {
    for (const a of day.activities) {
      if (a.rating !== undefined) problems.push(`Day ${day.day}: "${a.title}" carries a rating (${a.rating})`)
      if (!a.fixed && !a.templateId) problems.push(`Day ${day.day}: "${a.title}" has no templateId — not resolved from the catalogue`)
    }
  }
  return problems
}

const MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash'

// ------------------------------------------------------------- Live Test 1

async function liveTest1() {
  console.log('\n========== LIVE TEST 1 — Personalization ==========')
  console.log('Tokyo · Couple · Balanced · Food+Culture+Photography · ₱45,000/person · Mid-range')
  const req = request({
    destinationId: 'tokyo',
    travelers: { type: 'couple', adults: 2, children: 0 },
    travelStyle: 'balanced',
    interests: pick(['food', 'culture', 'photography']),
    budget: 45000,
    accommodation: 'midrange',
  })

  const outcome = await generateAIItinerary(req, { variant: 0 })
  if (!outcome.ok) {
    console.log(`RESULT: AI FAILED — reason=${outcome.failure.reason} detail=${outcome.failure.detail}`)
    return null
  }
  const it = outcome.itinerary
  console.log(`source: AI succeeded · days: ${it.days.length} · category mix: ${summarize(it)}`)
  console.log(`budget: ${it.budget.status} · ₱${it.budget.estimatedCost.toLocaleString('en-PH')}/person (target ₱${it.budget.targetBudget.toLocaleString('en-PH')}) · swapped ${it.budget.swapped} · removed ${it.budget.removed}`)
  printDays(it)
  return it
}

// ------------------------------------------------------------- Live Test 2

async function liveTest2() {
  console.log('\n========== LIVE TEST 2 — Different personality ==========')
  console.log('Tokyo · Friends · Packed · Shopping+Nightlife · ₱80,000/person · Luxury')
  const req = request({
    destinationId: 'tokyo',
    travelers: { type: 'friends', adults: 3, children: 0 },
    travelStyle: 'packed',
    interests: pick(['shopping', 'nightlife']),
    budget: 80000,
    accommodation: 'luxury',
  })

  const outcome = await generateAIItinerary(req, { variant: 0 })
  if (!outcome.ok) {
    console.log(`RESULT: AI FAILED — reason=${outcome.failure.reason} detail=${outcome.failure.detail}`)
    return null
  }
  const it = outcome.itinerary
  console.log(`source: AI succeeded · days: ${it.days.length} · category mix: ${summarize(it)}`)
  console.log(`budget: ${it.budget.status} · ₱${it.budget.estimatedCost.toLocaleString('en-PH')}/person (target ₱${it.budget.targetBudget.toLocaleString('en-PH')}) · swapped ${it.budget.swapped} · removed ${it.budget.removed}`)
  printDays(it)
  return it
}

// ------------------------------------------------------------- Live Test 3

/** Mirrors generateAIItinerary.ts's steps via its own exported building blocks, purely to expose the pre-fit number it doesn't return. */
async function liveTest3() {
  console.log('\n========== LIVE TEST 3 — AI + budget (constrained) ==========')
  const req = request({
    destinationId: 'tokyo',
    travelers: { type: 'couple', adults: 2, children: 0 },
    travelStyle: 'balanced',
    interests: pick(['food', 'culture']),
    budget: 22000,
    accommodation: 'budget',
  })
  console.log(`Tokyo · Couple · Balanced · Food+Culture · ₱${req.budget.toLocaleString('en-PH')}/person · Budget accommodation`)

  const tripDays = tripDaysFor(req)
  const dayBriefs = buildDayBriefs(req, tripDays)
  const { candidates } = buildCandidatePool(req, 0)
  console.log(`candidates offered to the model: ${candidates.length}`)

  const client = new GoogleGenAI({ apiKey: REAL_KEY })
  const system = buildSystemPrompt()
  let userPrompt = buildUserPrompt(req, dayBriefs, candidates)

  let plan: AIPlan | null = null
  for (let attempt = 0; attempt <= 2; attempt++) {
    const response = await client.models.generateContent({
      model: MODEL,
      contents: userPrompt,
      config: {
        systemInstruction: system,
        responseMimeType: 'application/json',
        responseJsonSchema: AI_PLAN_JSON_SCHEMA,
        maxOutputTokens: 8192,
      },
    })
    const text = response.text
    let parsed: unknown = null
    try {
      parsed = text ? JSON.parse(text) : null
    } catch {
      parsed = null
    }

    if (parsed === null) {
      console.log(`  attempt ${attempt}: model returned no parseable JSON`)
      userPrompt = buildRepairPrompt(userPrompt, ['Your response was not valid JSON matching the schema.'])
      continue
    }

    const validation = validateAIPlan(parsed, req, tripDays, dayBriefs)
    if (validation.ok) {
      console.log(`  attempt ${attempt}: validation PASSED`)
      plan = parsed as AIPlan
      break
    }
    console.log(`  attempt ${attempt}: validation FAILED — ${validation.issues.map((i) => i.code).join(', ')}`)
    for (const issue of validation.issues) console.log(`      · ${issue.message}`)
    userPrompt = buildRepairPrompt(userPrompt, validation.issues.map((i) => i.message))
  }

  if (!plan) {
    console.log('RESULT: validation never converged after 2 repair attempts — production code would fall back to the deterministic engine here')
    return null
  }

  const days = resolveAIPlan(plan, req, 0, tripDays)
  const preFit = estimateBudget(days, req)
  const fitted = fitToBudget(days, req, 0)
  const it = finishItinerary(req, 0, fitted)

  console.log(`AI's initial (pre-fit) plan: ₱${preFit.perPerson.toLocaleString('en-PH')}/person — ${preFit.withinBudget ? 'within budget' : 'over budget'}`)
  console.log(`budget fitter: swapped ${fitted.swapped}, removed ${fitted.removed}`)
  console.log(`final: ₱${it.budget.estimatedCost.toLocaleString('en-PH')}/person — ${it.budget.status} (target ₱${it.budget.targetBudget.toLocaleString('en-PH')})`)
  printDays(it)
  return it
}

// ------------------------------------------------------------- Live Test 4

function liveTest4(itineraries: Array<Itinerary | null>) {
  console.log('\n========== LIVE TEST 4 — Data integrity inspection ==========')
  let anyProblems = false
  for (const it of itineraries) {
    if (!it) continue
    const problems = scanForFabrication(it)
    if (problems.length > 0) {
      anyProblems = true
      console.log(`  "${it.title}": ${problems.length} problem(s)`)
      problems.forEach((p) => console.log(`    ✗ ${p}`))
    } else {
      console.log(`  "${it.title}": no fabricated ratings/records found — every activity resolves to a real templateId`)
    }
  }
  console.log(anyProblems ? 'RESULT: FABRICATION DETECTED' : 'RESULT: clean — nothing fabricated in any generated itinerary')
}

// ------------------------------------------------------------- Live Test 5

async function liveTest5() {
  console.log('\n========== LIVE TEST 5 — Fallback with no key ==========')
  const req = request({ destinationId: 'tokyo', interests: pick(['food']) })

  delete process.env.GEMINI_API_KEY
  const outcome = await generateAIItinerary(req, { variant: 0 })
  process.env.GEMINI_API_KEY = REAL_KEY // restore for anything after this

  if (outcome.ok) {
    console.log('RESULT: UNEXPECTED — generateAIItinerary succeeded with no key set')
    return
  }
  console.log(`generateAIItinerary failure reason: ${outcome.failure.reason}`)
  console.log(outcome.failure.reason === 'no_api_key' ? 'RESULT: correctly reports no_api_key' : 'RESULT: UNEXPECTED reason')
}

// ------------------------------------------------------------------- run

async function main() {
  console.log(`Model: ${MODEL}`)
  const it1 = await liveTest1()
  const it2 = await liveTest2()
  const it3 = await liveTest3()
  liveTest4([it1, it2, it3])
  await liveTest5()
  console.log('\nDone.')
}

main().catch((error) => {
  console.error('Live test script crashed:', error)
  process.exit(1)
})

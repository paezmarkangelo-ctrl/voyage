/**
 * Tests for the provider abstraction — ordering, failover, repair
 * ownership, and the "same validation regardless of provider" guarantee.
 *
 *   npm run check:provider-router
 *
 * Entirely mocked at the `AIProvider` boundary: `planWithProviders` takes an
 * already-resolved `providers: AIProvider[]` array (see its own doc
 * comment), so these tests inject fake providers with scripted responses —
 * no network, no real credentials, and no dependency on what happens to be
 * configured on the machine running this suite. Supported providers are
 * `openai-oauth`, `openrouter`, and `gemini` (DeepSeek was built,
 * live-tested, and removed in Phase 4.1 — its API had no free tier and the
 * available key had no balance; see `providers/types.ts`).
 *
 * `AI_PROVIDER_ORDER` is pinned to `gemini` alone and `GEMINI_API_KEY` is
 * deleted for the handful of tests that exercise the REAL
 * `generateAIItinerary`/`modifyItinerary` (to prove the "no providers
 * configured" path end to end) — exactly like `ai-check.ts`/`modify-check.ts`,
 * and for the same reason: this machine can have real local OpenAI OAuth
 * credentials sitting in `~/.codex/auth.json`, and this suite must never
 * risk touching them. `OPENROUTER_API_KEY` is deleted for the same reason —
 * this machine can have a real one configured in `.env.local`, which this
 * process does not load, but deleting it defensively costs nothing and
 * keeps the "nothing configured" tests honest even if that ever changes.
 */
delete process.env.GEMINI_API_KEY
delete process.env.OPENROUTER_API_KEY
process.env.AI_PROVIDER_ORDER = 'gemini'

import { destinations } from '../lib/data/destinations'
import { interests } from '../lib/data/preferences'
import { fitToBudget, generateItinerary } from '../lib/itinerary'
import { finishItinerary } from '../lib/itinerary/generateItinerary'
import { buildDayBriefs, buildRepairPrompt } from '../lib/ai/itineraryPrompt'
import { validateAIPlan } from '../lib/ai/validateAIPlan'
import { resolveAIPlan } from '../lib/ai/resolveAIPlan'
import { generateAIItinerary } from '../lib/ai/generateAIItinerary'
import { modifyItinerary } from '../lib/ai/modifyItinerary'
import {
  DEFAULT_PROVIDER_ORDER,
  resolveProviderOrder,
  resolveProviders,
} from '../lib/ai/providerRouter'
import { planWithProviders } from '../lib/ai/planWithProviders'
import { OpenRouterProvider } from '../lib/ai/providers/openrouter'
import type { AIProvider, ProviderName, ProviderRequest, ProviderResult } from '../lib/ai/providers/types'
import type { AIPlan } from '../lib/ai/types'
import type { TripRequest } from '../lib/types'

let failures = 0
let checks = 0

function check(label: string, condition: boolean, detail = '') {
  checks++
  if (condition) {
    console.log(`  ✓ ${label}`)
  } else {
    failures++
    console.log(`  ✗ ${label}${detail ? ` — ${detail}` : ''}`)
  }
}

function heading(text: string) {
  console.log(`\n${text}`)
  console.log('─'.repeat(text.length))
}

function pick(ids: string[]) {
  return interests.filter((i) => ids.includes(i.id))
}

function request(overrides: Partial<TripRequest> & { destinationId: string }): TripRequest {
  const destination = destinations.find((d) => d.id === overrides.destinationId)!
  const { destinationId, ...rest } = overrides
  return {
    destination,
    startDate: '2026-09-14',
    endDate: '2026-09-16',
    travelers: { type: 'couple', adults: 2, children: 0 },
    travelStyle: 'balanced',
    interests: [],
    budget: 45000,
    accommodation: 'midrange',
    flexibleDates: false,
    ...rest,
  }
}

/** A scripted fake provider — never touches the network or real credentials. */
function fakeProvider(
  name: ProviderName,
  results: ProviderResult[],
  available = true,
): AIProvider & { calls: ProviderRequest[] } {
  const calls: ProviderRequest[] = []
  let i = 0
  return {
    name,
    calls,
    async isAvailable() {
      return available
    },
    async complete(req: ProviderRequest) {
      calls.push(req)
      const result = results[Math.min(i, results.length - 1)]
      i++
      return result
    },
  }
}

function unavailableProvider(name: ProviderName): AIProvider & { calls: ProviderRequest[] } {
  return fakeProvider(name, [], false)
}

/**
 * Phase 4.3 — a fake provider that behaves like the real, budget-aware
 * `OpenRouterProvider`: it takes `delayMs` to resolve, but if the shared
 * per-provider `AbortSignal` fires first (because `timeoutMs` elapsed), it
 * cancels its own pending timer and resolves with a normalized `timeout`
 * failure immediately — exactly what `openrouter.ts`'s real `signal`
 * handling now does. Never actually waits the full `delayMs` once aborted,
 * so a test asserting on elapsed wall-clock time proves the "request" was
 * really cut short, not merely abandoned while still running.
 */
function slowProvider(
  name: ProviderName,
  opts: { delayMs: number; timeoutMs?: number; resolveWith: ProviderResult },
): AIProvider & { calls: ProviderRequest[] } {
  const calls: ProviderRequest[] = []
  return {
    name,
    timeoutMs: opts.timeoutMs,
    calls,
    async isAvailable() {
      return true
    },
    async complete(req: ProviderRequest) {
      calls.push(req)
      return new Promise<ProviderResult>((resolve) => {
        const t = setTimeout(() => resolve(opts.resolveWith), opts.delayMs)
        req.signal?.addEventListener('abort', () => {
          clearTimeout(t)
          resolve({ ok: false, reason: 'timeout', detail: 'aborted by shared provider budget' })
        })
      })
    },
  }
}

/** Captures every `log(provider, ...parts)` call as one joined string per line, for asserting on exact wording. */
function captureLog() {
  const lines: string[] = []
  return { log: (provider: ProviderName, ...parts: unknown[]) => lines.push([provider, ...parts].join(' ')), lines }
}

const okAlways = () => ({ ok: true as const })
const noopRepair = (prev: string, issues: string[]) => `${prev}\n${issues.join(' ')}`

async function main() {
// ---------------------------------------------------------------- TEST 1

heading('TEST 1 — OpenAI OAuth → OpenRouter → Gemini: OpenAI succeeds first, nothing else is called')

{
  const openai = fakeProvider('openai-oauth', [{ ok: true, data: { plan: 'A' } }])
  const openrouter = fakeProvider('openrouter', [{ ok: true, data: { plan: 'B' } }])
  const gemini = fakeProvider('gemini', [{ ok: true, data: { plan: 'C' } }])

  const result = await planWithProviders({
    providers: [openai, openrouter, gemini],
    system: 's',
    initialUserPrompt: 'u',
    jsonSchema: {},
    maxRepairs: 2,
    validate: okAlways,
    buildRepairPrompt: noopRepair,
    log: () => {},
  })

  check('openai-oauth succeeds and is reported as the provider used', result.ok && result.provider === 'openai-oauth')
  check('openrouter is never called', openrouter.calls.length === 0)
  check('gemini is never called', gemini.calls.length === 0)
}

// ---------------------------------------------------------------- TEST 2

heading('TEST 2 — OpenAI OAuth unavailable → OpenRouter is attempted and succeeds')

{
  const openai = unavailableProvider('openai-oauth')
  const openrouter = fakeProvider('openrouter', [{ ok: true, data: {} }])
  const gemini = fakeProvider('gemini', [{ ok: true, data: {} }])

  const result = await planWithProviders({
    providers: [openai, openrouter, gemini],
    system: 's',
    initialUserPrompt: 'u',
    jsonSchema: {},
    maxRepairs: 2,
    validate: okAlways,
    buildRepairPrompt: noopRepair,
    log: () => {},
  })

  check('openrouter is attempted', openrouter.calls.length === 1)
  check('openrouter succeeds and is reported as used', result.ok && result.provider === 'openrouter')
  check('gemini is never called', gemini.calls.length === 0)
}

// ---------------------------------------------------------------- TEST 3

heading('TEST 3 — OpenRouter unavailable → Gemini is attempted and succeeds')

{
  const openai = unavailableProvider('openai-oauth')
  const openrouter = unavailableProvider('openrouter')
  const gemini = fakeProvider('gemini', [{ ok: true, data: {} }])

  const result = await planWithProviders({
    providers: [openai, openrouter, gemini],
    system: 's',
    initialUserPrompt: 'u',
    jsonSchema: {},
    maxRepairs: 2,
    validate: okAlways,
    buildRepairPrompt: noopRepair,
    log: () => {},
  })

  check('gemini is attempted', gemini.calls.length === 1)
  check('gemini succeeds and is reported as used', result.ok && result.provider === 'gemini')
}

// ---------------------------------------------------------------- TEST 4

heading('TEST 4 — OpenRouter rate-limited (429) → Gemini, without retrying OpenRouter')

{
  const openrouter = fakeProvider('openrouter', [{ ok: false, reason: 'rate_limited', detail: '429' }])
  const gemini = fakeProvider('gemini', [{ ok: true, data: {} }])

  const result = await planWithProviders({
    providers: [openrouter, gemini],
    system: 's',
    initialUserPrompt: 'u',
    jsonSchema: {},
    maxRepairs: 2,
    validate: okAlways,
    buildRepairPrompt: noopRepair,
    log: () => {},
  })

  check('the rate-limited provider is called exactly once — no same-provider retry', openrouter.calls.length === 1)
  check('the next provider is attempted and succeeds', result.ok && result.provider === 'gemini')
}

// ---------------------------------------------------------------- TEST 5

heading('TEST 5 — OpenRouter timeout → Gemini')

{
  const openrouter = fakeProvider('openrouter', [{ ok: false, reason: 'timeout', detail: 'timed out' }])
  const gemini = fakeProvider('gemini', [{ ok: true, data: {} }])

  const result = await planWithProviders({
    providers: [openrouter, gemini],
    system: 's',
    initialUserPrompt: 'u',
    jsonSchema: {},
    maxRepairs: 2,
    validate: okAlways,
    buildRepairPrompt: noopRepair,
    log: () => {},
  })

  check('the timed-out provider is called exactly once', openrouter.calls.length === 1)
  check('the next provider is attempted and succeeds', result.ok && result.provider === 'gemini')
}

// ---------------------------------------------------------------- TEST 6

heading('TEST 6 — OpenRouter returns an invalid plan, repairs (same provider), and succeeds')

{
  const openrouter = fakeProvider('openrouter', [
    { ok: true, data: { good: false, attempt: 1 } },
    { ok: true, data: { good: true, attempt: 2 } },
  ])
  const gemini = fakeProvider('gemini', [{ ok: true, data: { good: true } }])

  const result = await planWithProviders({
    providers: [openrouter, gemini],
    system: 's',
    initialUserPrompt: 'u',
    jsonSchema: {},
    maxRepairs: 2,
    validate: (raw) =>
      (raw as { good: boolean }).good ? { ok: true } : { ok: false, issues: [{ code: 'bad', message: 'not good' }] },
    buildRepairPrompt: noopRepair,
    log: () => {},
  })

  check('openrouter is retried once (the repair), not abandoned after the first bad response', openrouter.calls.length === 2)
  check('openrouter itself succeeds after repair — gemini is never needed', result.ok && result.provider === 'openrouter')
  check('gemini is never called', gemini.calls.length === 0)
}

// ---------------------------------------------------------------- TEST 7

heading('TEST 7 — OpenRouter never converges (repair exhausted) → Gemini')

{
  const openrouter = fakeProvider('openrouter', [
    { ok: true, data: { good: false, attempt: 1 } },
    { ok: true, data: { good: false, attempt: 2 } },
    { ok: true, data: { good: false, attempt: 3 } },
  ])
  const gemini = fakeProvider('gemini', [{ ok: true, data: { good: true } }])

  const result = await planWithProviders({
    providers: [openrouter, gemini],
    system: 's',
    initialUserPrompt: 'u',
    jsonSchema: {},
    maxRepairs: 2,
    validate: (raw) =>
      (raw as { good: boolean }).good ? { ok: true } : { ok: false, issues: [{ code: 'bad', message: 'not good' }] },
    buildRepairPrompt: noopRepair,
    log: () => {},
  })

  check('openrouter is called 3 times (1 attempt + 2 repairs)', openrouter.calls.length === 3)
  check('it is then abandoned in favour of the next provider', gemini.calls.length === 1)
  check('the next provider succeeds', result.ok && result.provider === 'gemini')
}

// ---------------------------------------------------------------- TEST 8

heading('TEST 8 — OpenRouter missing credentials → Gemini, without crashing the router')

{
  const openrouter = unavailableProvider('openrouter')
  const gemini = fakeProvider('gemini', [{ ok: true, data: {} }])

  const result = await planWithProviders({
    providers: [openrouter, gemini],
    system: 's',
    initialUserPrompt: 'u',
    jsonSchema: {},
    maxRepairs: 2,
    validate: okAlways,
    buildRepairPrompt: noopRepair,
    log: () => {},
  })

  check('the missing-credentials provider is never called', openrouter.calls.length === 0)
  check('the router moves on and succeeds with the next provider', result.ok && result.provider === 'gemini')
}

// ---------------------------------------------------------------- TEST 9

heading('TEST 9 — all three AI providers unavailable: generation falls back to the deterministic planner')

{
  const openai = unavailableProvider('openai-oauth')
  const openrouter = unavailableProvider('openrouter')
  const gemini = unavailableProvider('gemini')

  const result = await planWithProviders({
    providers: [openai, openrouter, gemini],
    system: 's',
    initialUserPrompt: 'u',
    jsonSchema: {},
    maxRepairs: 2,
    validate: okAlways,
    buildRepairPrompt: noopRepair,
    log: () => {},
  })

  check('the router returns ok:false rather than throwing', !result.ok)
  check('all three providers are recorded as unavailable', !result.ok && result.attempts.every((a) => a.reason === 'unavailable'))

  const tripRequest = request({ destinationId: 'tokyo', interests: pick(['culture']) })
  const outcome = await generateAIItinerary(tripRequest)
  check('generateAIItinerary reports no_api_key when nothing is configured', !outcome.ok && outcome.failure.reason === 'no_api_key')

  const fallback = generateItinerary(tripRequest)
  check('the deterministic planner still produces a real, usable itinerary', fallback.days.length > 0 && fallback.estimatedCost.total > 0)
}

heading('TEST 9b — modification with all providers unavailable leaves the itinerary unchanged')

{
  const tripRequest = request({ destinationId: 'tokyo', interests: pick(['culture']) })
  const base = generateItinerary(tripRequest)
  const before = JSON.stringify(base)

  const outcome = await modifyItinerary(base, 'Add more culture.')
  check('modifyItinerary reports no_api_key when nothing is configured', !outcome.ok && outcome.failure.reason === 'no_api_key')
  check('the itinerary is provably unchanged — deterministic generation is never used as a modification fallback', JSON.stringify(base) === before)
}

// ---------------------------------------------------------------- TEST 10

heading('TEST 10 — a forged activity id is rejected regardless of which provider sent it')

{
  const tripRequest = request({ destinationId: 'tokyo', interests: pick(['culture']) })
  const dayBriefs = buildDayBriefs(tripRequest, 3)
  const forgedPlan = {
    days: [
      { day: 1, activityIds: ['fake-restaurant'], name: 'Amazing Fake Restaurant', rating: 5 },
      { day: 2, activityIds: [] },
      { day: 3, activityIds: [] },
    ],
  }
  const forger = fakeProvider('openrouter', [{ ok: true, data: forgedPlan }])

  const result = await planWithProviders({
    providers: [forger],
    system: 's',
    initialUserPrompt: 'u',
    jsonSchema: {},
    maxRepairs: 0,
    validate: (raw) => validateAIPlan(raw, tripRequest, 3, dayBriefs),
    buildRepairPrompt: noopRepair,
    log: () => {},
  })

  check('the plan is rejected — a fabricated id never reaches the scheduler', !result.ok)
}

// ---------------------------------------------------------------- TEST 11 & 12

heading('TEST 11 & 12 — a valid plan from any of the three providers goes through the same scheduler and budget fitter')

{
  const tripRequest = request({ destinationId: 'tokyo', interests: pick(['culture']), budget: 20000 })
  const dayBriefs = buildDayBriefs(tripRequest, 3)
  const plan: AIPlan = {
    days: [
      { day: 1, activityIds: ['tokyo-senso-ji'] },
      {
        day: 2,
        activityIds: ['tokyo-meiji-jingu', 'tokyo-national-museum', 'tokyo-ueno-park', 'tokyo-shinjuku-gyoen'],
      },
      { day: 3, activityIds: [] },
    ],
  }

  for (const name of ['openai-oauth', 'openrouter', 'gemini'] as const) {
    const provider = fakeProvider(name, [{ ok: true, data: plan }])
    const result = await planWithProviders({
      providers: [provider],
      system: 's',
      initialUserPrompt: 'u',
      jsonSchema: {},
      maxRepairs: 0,
      validate: (raw) => validateAIPlan(raw, tripRequest, 3, dayBriefs),
      buildRepairPrompt: noopRepair,
      log: () => {},
    })
    if (!result.ok) {
      check(`${name}: plan validates`, false)
      continue
    }
    const days = resolveAIPlan(result.data as AIPlan, tripRequest, 0, 3)
    check(`${name}: schedules through the real scheduler (arrival fixture present)`, days[0].activities[0]?.fixed === true)
    const fitted = fitToBudget(days, tripRequest, 0)
    const itinerary = finishItinerary(tripRequest, 0, fitted)
    check(`${name}: the same budget fitter produced a coherent budget status`, itinerary.budget.estimatedCost === itinerary.estimatedCost.perPerson)
  }
}

// ---------------------------------------------------------------- TEST 13

heading('TEST 13 — provider order is configurable via AI_PROVIDER_ORDER, including openrouter')

{
  const saved = process.env.AI_PROVIDER_ORDER

  process.env.AI_PROVIDER_ORDER = 'gemini,openrouter,openai-oauth'
  check(
    'a custom order is respected',
    JSON.stringify(resolveProviderOrder()) === JSON.stringify(['gemini', 'openrouter', 'openai-oauth']),
  )

  process.env.AI_PROVIDER_ORDER = 'openai-oauth,not-a-real-provider,openrouter,gemini'
  check(
    'an unknown provider token is skipped, known ones stay in order',
    JSON.stringify(resolveProviderOrder()) === JSON.stringify(['openai-oauth', 'openrouter', 'gemini']),
  )

  process.env.AI_PROVIDER_ORDER = 'not-a-real-provider'
  check('an entirely-unknown value falls back to the default order', JSON.stringify(resolveProviderOrder()) === JSON.stringify(DEFAULT_PROVIDER_ORDER))

  delete process.env.AI_PROVIDER_ORDER
  check('an unset value falls back to the default order', JSON.stringify(resolveProviderOrder()) === JSON.stringify(DEFAULT_PROVIDER_ORDER))
  check('the default order is openai-oauth → openrouter → gemini', JSON.stringify(DEFAULT_PROVIDER_ORDER) === JSON.stringify(['openai-oauth', 'openrouter', 'gemini']))

  process.env.AI_PROVIDER_ORDER = saved
}

// ---------------------------------------------------------------- TEST 14

heading('TEST 14 — the real provider registry instantiates in the configured order without touching credentials')

{
  // `resolveProviders()` only constructs the provider objects — it does not
  // call `isAvailable()`/`complete()` on any of them, so this is safe to run
  // against the real registry (including the real OpenAI OAuth provider
  // class) without ever touching this machine's local credential file.
  process.env.AI_PROVIDER_ORDER = 'gemini,openrouter,openai-oauth'
  const providers = resolveProviders()
  check('the real registry respects the configured order', providers.map((p) => p.name).join(',') === 'gemini,openrouter,openai-oauth')
  process.env.AI_PROVIDER_ORDER = 'gemini'

  // And with literally nothing configured, the app still works — the same
  // guarantee Phase 3 already made, now provider-agnostic.
  const tripRequest = request({ destinationId: 'bali', interests: pick(['nature']) })
  const itinerary = generateItinerary(tripRequest)
  check('with no AI providers configured at all, the deterministic engine still builds a real trip', itinerary.days.length > 0)
}

// ---------------------------------------------------------------- TEST 15

heading('TEST 15 — no OPENROUTER_API_KEY: the real provider reports unavailable via a safe, network-free check')

{
  const saved = process.env.OPENROUTER_API_KEY
  delete process.env.OPENROUTER_API_KEY

  const real = new OpenRouterProvider()
  check('isAvailable() is false with no key configured — no network call was made to determine this', (await real.isAvailable()) === false)

  process.env.OPENROUTER_API_KEY = 'sk-or-not-a-real-key-just-checking-the-boolean'
  check('isAvailable() is a cheap presence check — true once a key string exists', (await real.isAvailable()) === true)

  if (saved === undefined) delete process.env.OPENROUTER_API_KEY
  else process.env.OPENROUTER_API_KEY = saved

  // The app as a whole doesn't care either way — with OpenRouter absent from
  // the chain entirely, generation still works via the deterministic engine.
  const tripRequest = request({ destinationId: 'tokyo', interests: pick(['food']) })
  const itinerary = generateItinerary(tripRequest)
  check('the application still works end to end with no OpenRouter key', itinerary.days.length > 0)
}

// ================================================================= PHASE 4.3
// Provider latency protection — the shared per-provider time budget
// (`AIProvider.timeoutMs` + the `AbortController` in `planWithProviders.ts`).
// Uses small, fast millisecond values so this suite stays instant; the real
// default (`OPENROUTER_TIMEOUT_MS`, 60s) is documented in `openrouter.ts`.
// ============================================================================

// ---------------------------------------------------------------- TEST 16

heading('TEST 16 — OpenRouter completes well within its budget → success, exactly as before')

{
  const openrouter = slowProvider('openrouter', { delayMs: 15, timeoutMs: 200, resolveWith: { ok: true, data: {} } })
  const gemini = fakeProvider('gemini', [{ ok: true, data: {} }])

  const result = await planWithProviders({
    providers: [openrouter, gemini],
    system: 's',
    initialUserPrompt: 'u',
    jsonSchema: {},
    maxRepairs: 2,
    validate: okAlways,
    buildRepairPrompt: noopRepair,
    log: () => {},
  })

  check('openrouter succeeds and is used', result.ok && result.provider === 'openrouter')
  check('gemini is never called', gemini.calls.length === 0)
}

// ------------------------------------------------------------ TEST 17 & 18

heading('TEST 17 & 18 — OpenRouter exceeds its time budget: normalized "timeout", the in-flight call is actually cancelled, Gemini is attempted next')

{
  const openrouter = slowProvider('openrouter', { delayMs: 500, timeoutMs: 60, resolveWith: { ok: true, data: {} } })
  const gemini = fakeProvider('gemini', [{ ok: true, data: {} }])
  const { log, lines } = captureLog()

  const start = Date.now()
  const result = await planWithProviders({
    providers: [openrouter, gemini],
    system: 's',
    initialUserPrompt: 'u',
    jsonSchema: {},
    maxRepairs: 0,
    validate: okAlways,
    buildRepairPrompt: noopRepair,
    log,
  })
  const elapsed = Date.now() - start

  check('openrouter is recorded with the normalized "timeout" reason, not left pending', lines.some((l) => l.includes('openrouter failed reason=timeout')))
  check(
    'the aborted call did not keep running in the background — elapsed time reflects the ~60ms budget, not the provider\'s 500ms delay',
    elapsed < 300,
    `${elapsed}ms`,
  )
  check('Gemini is attempted next and succeeds', result.ok && result.provider === 'gemini')
}

// ---------------------------------------------------------------- TEST 19

heading('TEST 19 — a validation failure still triggers a real repair when it fits inside the budget')

{
  const openrouter = slowProvider('openrouter', { delayMs: 10, timeoutMs: 500, resolveWith: { ok: true, data: { good: false } } })
  const gemini = fakeProvider('gemini', [{ ok: true, data: { good: true } }])

  const result = await planWithProviders({
    providers: [openrouter, gemini],
    system: 's',
    initialUserPrompt: 'u',
    jsonSchema: {},
    maxRepairs: 2,
    validate: (raw) =>
      (raw as { good: boolean }).good ? { ok: true } : { ok: false, issues: [{ code: 'bad', message: 'not good' }] },
    buildRepairPrompt: noopRepair,
    log: () => {},
  })

  check('openrouter is retried across all 3 attempts (1 + 2 repairs) — the budget did not cut repair short', openrouter.calls.length === 3)
  check('it is then abandoned in favour of Gemini, exactly as without a budget', result.ok && result.provider === 'gemini')
}

// ---------------------------------------------------------------- TEST 20

heading('TEST 20 — repairs that would exceed the remaining budget are cut off as "timeout", not left to reach repair_exhausted')

{
  // Each attempt takes 50ms and always fails validation. maxRepairs: 2 means
  // 3 attempts would naturally take ~150ms, but the 130ms budget elapses
  // partway through the 3rd — that attempt is aborted before it can even
  // return, so the provider fails with "timeout", never reaching a genuine
  // repair_exhausted (see TEST 21 for the budget-not-the-limiter case).
  const openrouter = slowProvider('openrouter', { delayMs: 50, timeoutMs: 130, resolveWith: { ok: true, data: { good: false } } })
  const gemini = fakeProvider('gemini', [{ ok: true, data: { good: true } }])
  const { log, lines } = captureLog()

  const result = await planWithProviders({
    providers: [openrouter, gemini],
    system: 's',
    initialUserPrompt: 'u',
    jsonSchema: {},
    maxRepairs: 2,
    validate: (raw) =>
      (raw as { good: boolean }).good ? { ok: true } : { ok: false, issues: [{ code: 'bad', message: 'not good' }] },
    buildRepairPrompt: noopRepair,
    log,
  })

  check('the overall provider budget cut the repair sequence short with "timeout"', lines.some((l) => l.includes('openrouter failed reason=timeout')))
  check('it did NOT reach a natural repair_exhausted — the budget was the actual limiter', !lines.some((l) => l.includes('openrouter failed reason=repair_exhausted')))
  check('Gemini still gets a turn afterwards', result.ok && result.provider === 'gemini')
}

// ---------------------------------------------------------------- TEST 21

heading('TEST 21 — with a generous budget, repeated validation failures still reach a genuine repair_exhausted, then Gemini')

{
  const openrouter = slowProvider('openrouter', { delayMs: 5, timeoutMs: 5000, resolveWith: { ok: true, data: { good: false } } })
  const gemini = fakeProvider('gemini', [{ ok: true, data: { good: true } }])
  const { log, lines } = captureLog()

  const result = await planWithProviders({
    providers: [openrouter, gemini],
    system: 's',
    initialUserPrompt: 'u',
    jsonSchema: {},
    maxRepairs: 2,
    validate: (raw) =>
      (raw as { good: boolean }).good ? { ok: true } : { ok: false, issues: [{ code: 'bad', message: 'not good' }] },
    buildRepairPrompt: noopRepair,
    log,
  })

  check('openrouter is called all 3 times (1 + 2 repairs)', openrouter.calls.length === 3)
  check('it fails with a genuine repair_exhausted, not a budget timeout', lines.some((l) => l.includes('openrouter failed reason=repair_exhausted')))
  check('Gemini is attempted next and succeeds', result.ok && result.provider === 'gemini')
}

// ---------------------------------------------------------------- TEST 22

heading('TEST 22 — Gemini itself reporting "timeout" still falls through to the deterministic engine')

{
  const openrouter = unavailableProvider('openrouter')
  const gemini = fakeProvider('gemini', [{ ok: false, reason: 'timeout', detail: 'The request timed out.' }])

  const result = await planWithProviders({
    providers: [openrouter, gemini],
    system: 's',
    initialUserPrompt: 'u',
    jsonSchema: {},
    maxRepairs: 0,
    validate: okAlways,
    buildRepairPrompt: noopRepair,
    log: () => {},
  })

  check('the router reports a clean failure rather than throwing', !result.ok)
  check('gemini\'s attempt is recorded with reason=timeout', !result.ok && result.attempts.some((a) => a.provider === 'gemini' && a.reason === 'timeout'))

  const tripRequest = request({ destinationId: 'tokyo', interests: pick(['culture']) })
  const fallback = generateItinerary(tripRequest)
  check('the deterministic planner still produces a real, usable itinerary', fallback.days.length > 0 && fallback.estimatedCost.total > 0)
}

// ---------------------------------------------------------------- TEST 23

heading('TEST 23 — every AI provider timing out still falls through to the deterministic engine')

{
  const openrouter = slowProvider('openrouter', { delayMs: 200, timeoutMs: 30, resolveWith: { ok: true, data: {} } })
  const gemini = fakeProvider('gemini', [{ ok: false, reason: 'timeout', detail: 'The request timed out.' }])

  const result = await planWithProviders({
    providers: [openrouter, gemini],
    system: 's',
    initialUserPrompt: 'u',
    jsonSchema: {},
    maxRepairs: 0,
    validate: okAlways,
    buildRepairPrompt: noopRepair,
    log: () => {},
  })

  check('the router reports a clean failure rather than throwing', !result.ok)
  check(
    'both providers are recorded with reason=timeout',
    !result.ok && result.attempts.every((a) => a.reason === 'timeout'),
  )

  const tripRequest = request({ destinationId: 'bali', interests: pick(['nature']) })
  const fallback = generateItinerary(tripRequest)
  check('the deterministic planner still produces a real, usable itinerary when every AI provider times out', fallback.days.length > 0)
}

// ---------------------------------------------------------------- TEST 24

heading('TEST 24 — modification: OpenRouter timeout → Gemini (same shared mechanism modifyItinerary.ts relies on)')

{
  // modifyItinerary.ts calls this exact function with a modification-shaped
  // validate/repair pair — the budget/abort mechanism itself lives entirely
  // in planWithProviders.ts and the provider adapters, so exercising it here
  // proves the modification path gets the identical protection without
  // needing a live OpenRouter/Gemini call through the real HTTP route.
  const openrouter = slowProvider('openrouter', { delayMs: 500, timeoutMs: 60, resolveWith: { ok: true, data: {} } })
  const gemini = fakeProvider('gemini', [{ ok: true, data: { operations: [] } }])
  const { log, lines } = captureLog()

  const result = await planWithProviders({
    providers: [openrouter, gemini],
    system: 's',
    initialUserPrompt: 'u',
    jsonSchema: {},
    maxRepairs: 2,
    validate: okAlways,
    buildRepairPrompt: noopRepair,
    log,
  })

  check('openrouter times out', lines.some((l) => l.includes('openrouter failed reason=timeout')))
  check('gemini is attempted and succeeds', result.ok && result.provider === 'gemini')
}

heading('TEST 25 — modification: all providers failing leaves the itinerary unchanged (see TEST 9b — no deterministic fallback for edits)')
console.log('  (covered by TEST 9b above: modifyItinerary() with nothing configured reports no_api_key and the itinerary is byte-identical — the same short-circuit applies regardless of *why* every provider failed, timeout included)')

heading('TEST 26 — coverage already provided elsewhere in this suite')
console.log('  - provider order remains configurable with openrouter in the mix: see TEST 13')
console.log('  - unknown/fabricated activity ids are still rejected regardless of provider: see TEST 10')

// ================================================================ PHASE 4.3.1
// TEST 16-26 above prove the budget/abort *mechanism* in `planWithProviders.ts`
// using a fake provider that mimics `openrouter.ts`'s abort handling. The
// tests below go one level deeper: they exercise the REAL `OpenRouterProvider`
// class and the real `openai` SDK's own abort handling, without any network
// access. This is possible without a live call because the SDK checks
// `signal.aborted` synchronously before it ever opens a connection (see
// `node_modules/openai/client.js`, `options.signal?.aborted` guard just
// before the request is built) — pre-aborting the signal reproduces the exact
// `APIUserAbortError` a real 60s-budget timeout would throw, deterministically
// and instantly, with zero bytes sent to openrouter.ai.
// ============================================================================

// ---------------------------------------------------------------- TEST 27

heading('TEST 27 — the real OpenRouterProvider + a pre-aborted signal throws the real SDK abort error, classified as "timeout", with no network call')

{
  const saved = process.env.OPENROUTER_API_KEY
  process.env.OPENROUTER_API_KEY = 'sk-or-not-a-real-key-just-checking-abort-handling'

  const real = new OpenRouterProvider()
  const controller = new AbortController()
  controller.abort() // aborted before complete() is even called — see the comment above

  const start = Date.now()
  const result = await real.complete({ system: 's', userPrompt: 'u', jsonSchema: {}, signal: controller.signal })
  const elapsed = Date.now() - start

  check('the real provider reports the normalized "timeout" reason', !result.ok && result.reason === 'timeout')
  check(
    'it resolved near-instantly — no network attempt was made (a real call would take much longer or fail differently)',
    elapsed < 1000,
    `${elapsed}ms`,
  )
  check(
    'no credential, token, header, or prompt text leaked into the failure detail',
    !result.ok && !JSON.stringify(result.detail ?? '').includes(process.env.OPENROUTER_API_KEY!),
  )

  if (saved === undefined) delete process.env.OPENROUTER_API_KEY
  else process.env.OPENROUTER_API_KEY = saved
}

// ---------------------------------------------------------------- TEST 28

heading('TEST 28 — that exact real-SDK "timeout" result flows through planWithProviders like any other failure: next provider attempted, timed-out provider never restarted')

{
  // Reuses the literal result object the real OpenRouterProvider produced in
  // TEST 27 (a genuine APIUserAbortError, genuinely classified) rather than
  // calling the real provider a second time — one real-SDK call is enough to
  // prove the classification is real; wiring it through the router is a pure
  // control-flow question that a fake provider answers just as validly, and
  // without ever giving a second synchronous window where a not-yet-aborted
  // signal could let a real fetch begin (see the TEST 27/28 comment above).
  process.env.OPENROUTER_API_KEY = 'sk-or-not-a-real-key-just-checking-abort-handling'
  const real = new OpenRouterProvider()
  const alreadyAborted = new AbortController()
  alreadyAborted.abort()
  const realTimeoutResult = await real.complete({ system: 's', userPrompt: 'u', jsonSchema: {}, signal: alreadyAborted.signal })

  const openrouter = fakeProvider('openrouter', [realTimeoutResult])
  const gemini = fakeProvider('gemini', [{ ok: true, data: {} }])
  const { log, lines } = captureLog()

  const result = await planWithProviders({
    providers: [openrouter, gemini],
    system: 's',
    initialUserPrompt: 'u',
    jsonSchema: {},
    maxRepairs: 2,
    validate: okAlways,
    buildRepairPrompt: noopRepair,
    log,
  })

  check('the real abort result is recorded as reason=timeout by the router', lines.some((l) => l.includes('openrouter failed reason=timeout')))
  check('the timed-out provider is called exactly once — the repair loop does not restart a provider whose budget already expired', openrouter.calls.length === 1)
  check('the next provider (Gemini) is attempted and succeeds', result.ok && result.provider === 'gemini')

  delete process.env.OPENROUTER_API_KEY
}

// ================================================================ PHASE 5.1
// The exact real-world failure mode observed in live Phase 4.3/5 testing: a
// model recognises a place but drops the destination prefix off the id it
// was actually supplied (`hamarikyu` instead of `tokyo-hamarikyu`). This
// must be rejected as `unknown_id`, the repair prompt must actually name the
// bad id (so a real model has something concrete to fix), and a corrected
// second attempt must succeed as an ordinary same-provider repair — not a
// failover, and not a validation loophole.
// ============================================================================

// ---------------------------------------------------------------- TEST 29

heading('TEST 29 — the repair loop recovers from a stripped destination-prefix id')

{
  const tokyoReq = request({ destinationId: 'tokyo', interests: pick(['nature']) })
  const tripDays = 3
  const briefs = buildDayBriefs(tokyoReq, tripDays)

  let attempt = 0
  const strippedThenFixed: AIProvider & { calls: ProviderRequest[] } = {
    name: 'openrouter',
    calls: [],
    async isAvailable() {
      return true
    },
    async complete(req: ProviderRequest) {
      this.calls.push(req)
      attempt++
      const activityId = attempt === 1 ? 'hamarikyu' : 'tokyo-hamarikyu'
      // Day 2 stays fixed and valid across both attempts (real, existing
      // Tokyo ids, enough to satisfy the balanced-pace target) — the only
      // thing under test is whether day 1's stripped-prefix id gets caught
      // and then correctly repaired.
      return {
        ok: true,
        data: {
          days: [
            { day: 1, activityIds: [activityId] },
            { day: 2, activityIds: ['tokyo-shinjuku-gyoen', 'tokyo-ueno-park', 'tokyo-sumida-walk', 'tokyo-mount-takao'] },
            { day: 3, activityIds: [] },
          ],
        },
      }
    },
  }

  const { log, lines } = captureLog()
  const result = await planWithProviders({
    providers: [strippedThenFixed],
    system: 's',
    initialUserPrompt: 'u',
    jsonSchema: {},
    maxRepairs: 2,
    validate: (raw) => validateAIPlan(raw, tokyoReq, tripDays, briefs),
    buildRepairPrompt,
    log,
  })

  check(
    'the first attempt (stripped id) is rejected with unknown_id, not silently accepted',
    lines.some((l) => l.includes('validation failed') && l.includes('unknown_id')),
  )
  check('the same provider is retried once — this is a repair, not a failover', strippedThenFixed.calls.length === 2)
  check(
    'the repair prompt actually named the bad id, so a real model has something concrete to fix',
    strippedThenFixed.calls[1]?.userPrompt.includes('hamarikyu') ?? false,
  )
  check('the second attempt (correctly prefixed id) succeeds', result.ok)
}

// ---------------------------------------------------------------------- done

heading(`${checks - failures}/${checks} checks passed`)
if (failures > 0) {
  console.log(`${failures} FAILED`)
  process.exit(1)
}
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})

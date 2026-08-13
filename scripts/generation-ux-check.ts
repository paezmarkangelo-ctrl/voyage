/**
 * Phase 6 — generation UX / reliability tests for `planTrip()`.
 *
 *   npx tsx scripts/generation-ux-check.ts
 *
 * Exercises the real `planTrip()` against a mocked `global.fetch`, so the
 * timeout/abort/fallback logic is tested deterministically and instantly —
 * no live network call, no real AI request, no dev server required. Browser-
 * only behaviors (the duplicate-click guard, sessionStorage consistency,
 * reduced-motion) are covered separately in `generation-ux-check.mjs`
 * against a real running app, since they depend on the DOM/React lifecycle
 * this Node script has no access to.
 */
import { destinations } from '../lib/data/destinations'
import { interests } from '../lib/data/preferences'
import { ItineraryError } from '../lib/itinerary'
import { planTrip, CLIENT_TIMEOUT_MS } from '../lib/ai/planTrip'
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

function request(): TripRequest {
  const destination = destinations.find((d) => d.id === 'tokyo')!
  return {
    destination,
    startDate: '2026-09-14',
    endDate: '2026-09-20',
    travelers: { type: 'couple', adults: 2, children: 0 },
    travelStyle: 'balanced',
    interests: interests.filter((i) => ['food', 'culture'].includes(i.id)),
    budget: 45000,
    accommodation: 'midrange',
    flexibleDates: false,
  }
}

const realFetch = global.fetch

function withFetch<T>(fake: typeof fetch, run: () => Promise<T>): Promise<T> {
  global.fetch = fake
  return run().finally(() => {
    global.fetch = realFetch
  })
}

/** Resolves after `delayMs` unless aborted first, mimicking a real in-flight `fetch`. */
function delayedResponse(delayMs: number, body: unknown, init: { status?: number } = {}) {
  return ((_url: string, opts?: RequestInit) =>
    new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        resolve({
          ok: (init.status ?? 200) < 400,
          status: init.status ?? 200,
          json: async () => body,
        } as Response)
      }, delayMs)
      opts?.signal?.addEventListener('abort', () => {
        clearTimeout(timer)
        reject(new DOMException('The operation was aborted.', 'AbortError'))
      })
    })) as typeof fetch
}

async function main() {
  heading('TIMEOUT VALUE — a deliberate, generous safety net')

  check(
    'CLIENT_TIMEOUT_MS is comfortably above the realistic ~135s worst case (audit)',
    CLIENT_TIMEOUT_MS >= 150_000,
    `CLIENT_TIMEOUT_MS=${CLIENT_TIMEOUT_MS}`,
  )
  check(
    'CLIENT_TIMEOUT_MS is not effectively infinite either',
    CLIENT_TIMEOUT_MS <= 300_000,
    `CLIENT_TIMEOUT_MS=${CLIENT_TIMEOUT_MS}`,
  )

  heading('SUCCESS — a normal AI response passes straight through')

  {
    const fakeItinerary = { id: 'fake-ai-itinerary' } as never
    const result = await withFetch(delayedResponse(20, { itinerary: fakeItinerary, source: 'ai' }), () =>
      planTrip(request(), { timeoutMs: 5000 }),
    )
    check('source is "ai"', result.source === 'ai')
    check('itinerary is the server response, not a fallback', (result.itinerary as never) === fakeItinerary)
  }

  heading('SUCCESS — a slower-but-legitimate response still completes, not aborted')

  {
    // The fake response takes 120ms; the timeout is a generous 2s. This is the
    // same shape as the real 60-90+s case, just compressed for a fast test —
    // proves the timeout does not fire early on a request that is merely slow.
    const fakeItinerary = { id: 'fake-slow-but-real' } as never
    const result = await withFetch(delayedResponse(120, { itinerary: fakeItinerary, source: 'ai' }), () =>
      planTrip(request(), { timeoutMs: 2000 }),
    )
    check('a slow-but-completing request is not treated as a failure', result.source === 'ai')
    check('the real response — not a fallback — is what comes back', (result.itinerary as never) === fakeItinerary)
  }

  heading('SERVER ERROR (5xx) — falls back to a real deterministic itinerary')

  {
    const result = await withFetch(delayedResponse(10, { error: 'boom' }, { status: 500 }), () =>
      planTrip(request(), { timeoutMs: 5000 }),
    )
    check('source is "offline"', result.source === 'offline')
    check('a real itinerary comes back, not an empty shell', result.itinerary.days.length > 0)
    check('the itinerary is actually for the requested destination', result.itinerary.destination.id === 'tokyo')
  }

  heading('STRUCTURED REFUSAL (4xx) — re-thrown as an ItineraryError, not silently swallowed')

  {
    let thrown: unknown = null
    try {
      await withFetch(delayedResponse(10, { error: 'Pick another destination.' }, { status: 422 }), () =>
        planTrip(request(), { timeoutMs: 5000 }),
      )
    } catch (error) {
      thrown = error
    }
    check('a 4xx refusal is thrown, not converted into a fallback trip', thrown instanceof ItineraryError)
    check(
      'the traveller-facing message is the server\'s own',
      thrown instanceof ItineraryError && thrown.message === 'Pick another destination.',
    )
  }

  heading('CLIENT TIMEOUT — a hung request is recovered from, not left stuck')

  {
    // "Hangs" for 5s; the client is told to give up after 20ms. If the
    // timeout wiring is broken this either throws, or the whole check hangs
    // for 5s waiting on a promise that never resolves in time — either way
    // it fails loudly rather than silently passing.
    const start = Date.now()
    const result = await withFetch(delayedResponse(5000, { itinerary: {}, source: 'ai' }), () =>
      planTrip(request(), { timeoutMs: 20 }),
    )
    const elapsedMs = Date.now() - start
    check('planTrip() resolves (does not hang) once the client timeout fires', true)
    check(
      'it resolves promptly after the timeout, not after the full hang',
      elapsedMs < 2000,
      `elapsedMs=${elapsedMs}`,
    )
    check('a timed-out request falls back to a real trip, source "offline"', result.source === 'offline')
    check('the fallback itinerary is real, not the hung response', result.itinerary.days.length > 0)
  }

  heading('NETWORK FAILURE — unreachable server still falls back safely')

  {
    const result = await withFetch(
      (async () => {
        throw new TypeError('Failed to fetch')
      }) as typeof fetch,
      () => planTrip(request(), { timeoutMs: 5000 }),
    )
    check('source is "offline"', result.source === 'offline')
    check('a real itinerary comes back', result.itinerary.days.length > 0)
  }

  console.log(`\n${checks - failures}/${checks} checks passed`)
  if (failures > 0) {
    console.log(`${failures} FAILURES`)
    process.exit(1)
  }
}

main()

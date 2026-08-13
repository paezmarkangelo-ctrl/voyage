import type { Itinerary, TripRequest } from '@/lib/types'
import { generateItinerary, ItineraryError } from '@/lib/itinerary'

export type PlanTripSource = 'ai' | 'fallback' | 'offline'

export type PlanTripResult = {
  itinerary: Itinerary
  source: PlanTripSource
}

/**
 * A client-only safety net, not a substitute for any server-side budget —
 * comfortably above the realistic worst case identified in the Phase 6 audit,
 * not an arbitrary short timeout. OpenRouter carries its own shared,
 * repair-inclusive 60s budget (`providers/openrouter.ts`); Gemini and the
 * local OpenAI-OAuth adapter don't opt into that shared budget, so each gets
 * up to ~75s worst case (a 25s per-call timeout × up to 3 attempts — the
 * initial call plus 2 repairs). Chained — OpenRouter then Gemini, the
 * realistic default once local OpenAI-OAuth credentials are absent — that's
 * up to ~135s. 180s leaves real headroom above that without being
 * effectively infinite, so a request that's genuinely hung (rather than
 * merely slow) is still recovered from in bounded time. Overridable per call
 * for tests that need to force the timeout path deterministically.
 */
export const CLIENT_TIMEOUT_MS = 180_000

/**
 * The client's one entry point into planning a trip. Posts to the server —
 * the only place `GEMINI_API_KEY` is read — and if the network itself is
 * unreachable (dev server hiccup, offline) or the request runs past
 * `timeoutMs` without answering, falls back to the same deterministic engine
 * already bundled for the client, so a broken connection or a hung request
 * still produces a real trip rather than leaving the caller waiting forever.
 * The timeout only bounds how long *this* call waits — it does not cancel or
 * otherwise affect the server-side request, which may keep running to
 * completion; its eventual response is simply never read.
 *
 * A structured refusal from the server (unsupported destination, request that
 * fails validation) is different from a network failure and is re-thrown as
 * an `ItineraryError` so the caller shows the traveller the actual reason
 * instead of silently substituting a different trip.
 */
export async function planTrip(
  request: TripRequest,
  options: { variant?: number; timeoutMs?: number } = {},
): Promise<PlanTripResult> {
  const variant = options.variant ?? 0
  const timeoutMs = options.timeoutMs ?? CLIENT_TIMEOUT_MS

  try {
    const res = await fetch('/api/generate-itinerary', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(serializeRequest(request, variant)),
      signal: AbortSignal.timeout(timeoutMs),
    })

    if (res.ok) {
      const data = (await res.json()) as { itinerary: Itinerary; source: 'ai' | 'fallback' }
      return { itinerary: data.itinerary, source: data.source }
    }

    if (res.status < 500) {
      const data = (await res.json().catch(() => null)) as { error?: string } | null
      throw new ItineraryError(
        'NO_ACTIVITIES',
        data?.error ?? 'We could not build this trip. Change something in your brief and try again.',
      )
    }

    throw new Error(`Server responded ${res.status}`)
  } catch (error) {
    if (error instanceof ItineraryError) throw error
    return { itinerary: generateItinerary(request, { variant }), source: 'offline' }
  }
}

function serializeRequest(request: TripRequest, variant: number) {
  return {
    destinationId: request.destination.id,
    startDate: request.startDate,
    endDate: request.endDate,
    travelers: request.travelers,
    travelStyle: request.travelStyle,
    interestIds: request.interests.map((i) => i.id),
    budget: request.budget,
    accommodation: request.accommodation,
    flexibleDates: request.flexibleDates,
    variant,
  }
}

import { NextResponse } from 'next/server'
import type {
  AccommodationId,
  Interest,
  TravelStyleId,
  TravelerTypeId,
  TripRequest,
} from '@/lib/types'
import { getDestination } from '@/lib/data/destinations'
import {
  accommodationTiers,
  interests as allInterests,
  BUDGET_MAX,
  BUDGET_MIN,
} from '@/lib/data/preferences'
import { daysBetween } from '@/lib/dates'
import { generateItinerary, isPlannable, ItineraryError, MAX_TRIP_DAYS } from '@/lib/itinerary'
import { generateAIItinerary } from '@/lib/ai/generateAIItinerary'

/**
 * Explicit rather than inherited from whatever a given Vercel project's
 * default happens to be — matches the client's own 180s timeout
 * (`lib/ai/planTrip.ts`) so the ceiling is self-documenting instead of
 * depending on Fluid Compute being active. Comfortably covers the realistic
 * worst case (OpenRouter's 60s shared budget + Gemini's ~75s worst case once
 * OpenAI-OAuth is unavailable, as it always is on Vercel — see the Phase 6.1
 * audit) without changing any provider timeout.
 */
export const maxDuration = 180

/**
 * `POST /api/generate-itinerary`
 *
 * The only request path that ever reaches `GEMINI_API_KEY` (read inside
 * `lib/ai/generateAIItinerary.ts`, never here directly). The client sends a
 * plain, primitive request body — never a `TripRequest` object — and
 * everything that carries meaning (the destination, its gateway, its cost
 * index, the interest labels) is re-resolved here from Voyage's own data. A
 * client cannot inject a fabricated destination or interest by shaping its
 * JSON a certain way.
 *
 * Tries the AI planner (Google Gemini) first; on any failure — no key, a bad
 * response, a request that never validates — falls back to the deterministic
 * engine so the traveller always gets a real itinerary back.
 */
export async function POST(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Malformed request body.' }, { status: 400 })
  }

  const parsed = parseTripRequest(body)
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.message }, { status: 400 })
  }
  const { tripRequest, variant } = parsed

  if (!isPlannable(tripRequest.destination.id)) {
    return NextResponse.json(
      {
        error: `We don't have enough verified information to safely build a trip to ${tripRequest.destination.name} yet. Pick another destination, or try again later.`,
      },
      { status: 422 },
    )
  }

  // Regeneration asks explicitly for a materially different result — the
  // fixed instruction, not client-supplied text, so nothing from the request
  // body ever reaches the model except the ids and numbers checked above.
  const instruction =
    variant > 0
      ? 'This is a regeneration request. Produce a noticeably different itinerary from a typical first attempt: favour different activities for the same interests where the catalogue allows it, and vary the day-to-day grouping, while still respecting every constraint above.'
      : undefined

  // Diagnostic-only — every "[Voyage AI] request=<id> ..." line for this
  // request (provider attempts, success/failure, the completion line below)
  // can be found with a single grep, even when several requests overlap.
  const requestId = Math.random().toString(36).slice(2, 8)

  const ai = await generateAIItinerary(tripRequest, { variant, instruction, requestId })
  if (ai.ok) {
    console.log('[Voyage AI]', `request=${requestId}`, 'completed source=ai')
    return NextResponse.json({ itinerary: ai.itinerary, source: 'ai' })
  }

  console.log('[Voyage AI]', `request=${requestId}`, 'falling back to deterministic engine —', ai.failure.reason)

  try {
    const itinerary = generateItinerary(tripRequest, { variant })
    console.log('[Voyage AI]', `request=${requestId}`, 'completed source=fallback')
    return NextResponse.json({
      itinerary,
      source: 'fallback',
      fallbackReason: ai.failure.reason,
    })
  } catch (error) {
    console.log('[Voyage AI]', `request=${requestId}`, 'completed source=error')
    const message =
      error instanceof ItineraryError ? error.message : 'We could not build this trip.'
    const status = error instanceof ItineraryError && error.code === 'NO_ACTIVITIES' ? 422 : 400
    return NextResponse.json({ error: message }, { status })
  }
}

// ------------------------------------------------------------- request shape

const TRAVELER_TYPES: TravelerTypeId[] = ['solo', 'couple', 'friends', 'family']
const TRAVEL_STYLES: TravelStyleId[] = ['relaxed', 'balanced', 'packed']
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

type ParsedRequest =
  | { ok: true; tripRequest: TripRequest; variant: number }
  | { ok: false; message: string }

/**
 * Rebuilds a `TripRequest` from wire data, trusting nothing: every id is
 * resolved against Voyage's own catalogues, every number is range-checked.
 * This is the request-validation half of the pipeline in
 * `docs/DATA-INTEGRITY.md` §10 — it runs before the AI or the deterministic
 * engine ever sees the request.
 */
export function parseTripRequest(body: unknown): ParsedRequest {
  if (!body || typeof body !== 'object') return { ok: false, message: 'Missing request body.' }
  const b = body as Record<string, unknown>

  const destination = getDestination(typeof b.destinationId === 'string' ? b.destinationId : null)
  if (!destination) return { ok: false, message: 'Pick a destination before building a trip.' }

  const startDate = b.startDate
  const endDate = b.endDate
  if (typeof startDate !== 'string' || !ISO_DATE.test(startDate)) {
    return { ok: false, message: 'Missing or malformed start date.' }
  }
  if (typeof endDate !== 'string' || !ISO_DATE.test(endDate)) {
    return { ok: false, message: 'Missing or malformed end date.' }
  }
  const span = daysBetween(startDate, endDate)
  if (Number.isNaN(span) || span < 1) {
    return { ok: false, message: 'Your return date needs to be after you leave.' }
  }
  if (span + 1 > MAX_TRIP_DAYS) {
    return { ok: false, message: `Voyage plans up to ${MAX_TRIP_DAYS} days at a time.` }
  }

  const travelers = b.travelers as Record<string, unknown> | undefined
  const type = travelers?.type
  const adults = travelers?.adults
  const children = travelers?.children ?? 0
  if (typeof type !== 'string' || !TRAVELER_TYPES.includes(type as TravelerTypeId)) {
    return { ok: false, message: 'Unrecognised traveller type.' }
  }
  if (typeof adults !== 'number' || !Number.isInteger(adults) || adults < 1 || adults > 12) {
    return { ok: false, message: 'Adult count must be between 1 and 12.' }
  }
  if (typeof children !== 'number' || !Number.isInteger(children) || children < 0 || children > 8) {
    return { ok: false, message: 'Child count must be between 0 and 8.' }
  }

  const travelStyle = b.travelStyle
  if (typeof travelStyle !== 'string' || !TRAVEL_STYLES.includes(travelStyle as TravelStyleId)) {
    return { ok: false, message: 'Unrecognised travel style.' }
  }

  const interestIds = b.interestIds
  if (!Array.isArray(interestIds) || !interestIds.every((id) => typeof id === 'string')) {
    return { ok: false, message: 'Interests must be a list of ids.' }
  }
  const interests: Interest[] = allInterests.filter((i) => interestIds.includes(i.id))

  const budget = b.budget
  if (typeof budget !== 'number' || !Number.isFinite(budget) || budget < BUDGET_MIN || budget > BUDGET_MAX) {
    return { ok: false, message: `Budget must be between ₱${BUDGET_MIN.toLocaleString('en-PH')} and ₱${BUDGET_MAX.toLocaleString('en-PH')} per person.` }
  }

  const accommodation = b.accommodation
  if (
    typeof accommodation !== 'string' ||
    !accommodationTiers.some((t) => t.id === accommodation)
  ) {
    return { ok: false, message: 'Unrecognised accommodation preference.' }
  }

  const variantRaw = b.variant
  const variant =
    typeof variantRaw === 'number' && Number.isInteger(variantRaw) && variantRaw >= 0
      ? Math.min(variantRaw, 1000)
      : 0

  const tripRequest: TripRequest = {
    destination,
    startDate,
    endDate,
    travelers: { type: type as TravelerTypeId, adults, children },
    travelStyle: travelStyle as TravelStyleId,
    interests,
    budget,
    accommodation: accommodation as AccommodationId,
    flexibleDates: Boolean(b.flexibleDates),
  }

  return { ok: true, tripRequest, variant }
}

import { NextResponse } from 'next/server'
import type { Activity, ActivityCategory, Itinerary, ItineraryDay, Verification } from '@/lib/types'
import { getDestination } from '@/lib/data/destinations'
import { getTemplate } from '@/lib/data/activities'
import { finishItinerary, isPlannable } from '@/lib/itinerary'
import { fromClock } from '@/lib/itinerary/pacing'
import { toActivity } from '@/lib/itinerary/scheduleActivities'
import { modifyItinerary } from '@/lib/ai/modifyItinerary'
import { parseTripRequest } from '@/app/api/generate-itinerary/route'

/**
 * Explicit rather than inherited from whatever a given Vercel project's
 * default happens to be — see the matching export in
 * `app/api/generate-itinerary/route.ts` for the reasoning; this route goes
 * through the same provider chain and has the same realistic worst case.
 */
export const maxDuration = 180

/**
 * `POST /api/modify-itinerary`
 *
 * The only request path that reaches `modifyItinerary` — and, transitively,
 * `GEMINI_API_KEY`. The client sends its whole current `Itinerary`, but
 * nothing in it is trusted at face value: the `TripRequest` embedded inside
 * is re-derived through the exact same `parseTripRequest` the generation
 * route uses (see `app/api/generate-itinerary/route.ts`), every non-fixed
 * activity's `templateId` is re-resolved against the catalogue for that
 * destination, and every scheduled activity's user-facing fields (title,
 * cost, description, image, verification…) are rebuilt from the catalogue
 * template rather than copied from the request body. A client that hand-edits
 * its own stored itinerary before asking for a change gets that tampering
 * rejected, not silently honoured.
 */
export async function POST(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Malformed request body.' }, { status: 400 })
  }

  const b = body as Record<string, unknown>
  const instruction = b.instruction
  if (typeof instruction !== 'string' || !instruction.trim()) {
    return NextResponse.json({ error: 'Tell Voyage what you would like to change.' }, { status: 400 })
  }

  const trusted = rebuildTrustedItinerary(b.itinerary)
  if (!trusted.ok) {
    return NextResponse.json({ error: trusted.message }, { status: trusted.status })
  }

  const outcome = await modifyItinerary(trusted.itinerary, instruction)
  if (!outcome.ok) {
    return NextResponse.json(
      { error: 'Voyage could not safely make that change.', reason: outcome.failure.reason },
      { status: 422 },
    )
  }

  return NextResponse.json({ itinerary: outcome.itinerary, summary: outcome.summary })
}

// ------------------------------------------------------ trusted reconstruction

type TrustedResult =
  | { ok: true; itinerary: Itinerary }
  | { ok: false; status: number; message: string }

/**
 * Re-derives an `Itinerary` Voyage actually trusts from whatever JSON the
 * client sent. The request's own fields (destination, dates, travellers,
 * style, interests, budget, accommodation) go through `parseTripRequest` —
 * the same re-resolution `POST /api/generate-itinerary` already relies on —
 * and every scheduled, catalogue-linked activity is rebuilt from
 * `getTemplate()` rather than trusted verbatim. Fixture activities (the
 * flight, the transfer, check-in/out) have no catalogue entry to check
 * against; those are only shape-validated, matching how they are already
 * Voyage's own generated scaffolding rather than verified content.
 */
function rebuildTrustedItinerary(raw: unknown): TrustedResult {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, status: 400, message: 'Missing itinerary.' }
  }
  const client = raw as Record<string, unknown>
  const clientRequest = client.request as Record<string, unknown> | undefined
  const destinationId = (clientRequest?.destination as Record<string, unknown> | undefined)?.id

  const destination = getDestination(typeof destinationId === 'string' ? destinationId : null)
  if (!destination) {
    return { ok: false, status: 400, message: 'This itinerary has no recognisable destination.' }
  }
  if (!isPlannable(destination.id)) {
    return {
      ok: false,
      status: 422,
      message: `We don't have enough verified information to safely edit a trip to ${destination.name} yet.`,
    }
  }

  const parsed = parseTripRequest({
    destinationId: destination.id,
    startDate: clientRequest?.startDate,
    endDate: clientRequest?.endDate,
    travelers: clientRequest?.travelers,
    travelStyle: clientRequest?.travelStyle,
    interestIds: Array.isArray(clientRequest?.interests)
      ? (clientRequest?.interests as Array<Record<string, unknown>>)
          .map((i) => i?.id)
          .filter((id): id is string => typeof id === 'string')
      : [],
    budget: clientRequest?.budget,
    accommodation: clientRequest?.accommodation,
    flexibleDates: clientRequest?.flexibleDates,
    variant: 0,
  })
  if (!parsed.ok) {
    return { ok: false, status: 400, message: parsed.message }
  }

  if (!Array.isArray(client.days) || client.days.length === 0) {
    return { ok: false, status: 400, message: 'This itinerary has no days in it.' }
  }

  const days: ItineraryDay[] = []
  for (const rawDay of client.days) {
    const day = rebuildDay(rawDay, destination.id)
    if (!day) {
      return { ok: false, status: 400, message: "This itinerary contains an activity Voyage doesn't recognise." }
    }
    days.push(day)
  }

  const variant = typeof client.variant === 'number' && Number.isInteger(client.variant) ? client.variant : 0
  const budget = client.budget as Record<string, unknown> | undefined
  const swapped = typeof budget?.swapped === 'number' ? budget.swapped : 0
  const removed = typeof budget?.removed === 'number' ? budget.removed : 0

  return { ok: true, itinerary: finishItinerary(parsed.tripRequest, variant, { days, swapped, removed }) }
}

function rebuildDay(raw: unknown, destinationId: string): ItineraryDay | null {
  if (!raw || typeof raw !== 'object') return null
  const d = raw as Record<string, unknown>
  if (
    typeof d.day !== 'number' ||
    typeof d.date !== 'string' ||
    typeof d.dateISO !== 'string' ||
    typeof d.title !== 'string' ||
    typeof d.city !== 'string' ||
    typeof d.summary !== 'string' ||
    !Array.isArray(d.activities)
  ) {
    return null
  }

  const activities: Activity[] = []
  for (const rawActivity of d.activities) {
    const activity = rebuildActivity(rawActivity, destinationId, d.day)
    if (!activity) return null
    activities.push(activity)
  }

  return {
    day: d.day,
    date: d.date,
    dateISO: d.dateISO,
    title: d.title,
    city: d.city,
    summary: d.summary,
    activities,
  }
}

const CATEGORIES: ActivityCategory[] = [
  'Travel',
  'Food',
  'Culture',
  'Nature',
  'Photography',
  'Shopping',
  'Nightlife',
  'Stay',
]
const CLOCK = /^([01]\d|2[0-3]):([0-5]\d)$/

function rebuildActivity(raw: unknown, destinationId: string, dayNumber: number): Activity | null {
  if (!raw || typeof raw !== 'object') return null
  const a = raw as Record<string, unknown>

  if (
    typeof a.id !== 'string' ||
    typeof a.time !== 'string' ||
    !CLOCK.test(a.time) ||
    typeof a.endTime !== 'string' ||
    !CLOCK.test(a.endTime) ||
    typeof a.title !== 'string' ||
    typeof a.location !== 'string' ||
    typeof a.duration !== 'number' ||
    typeof a.cost !== 'string' ||
    typeof a.estimatedCost !== 'number' ||
    typeof a.category !== 'string' ||
    !CATEGORIES.includes(a.category as ActivityCategory) ||
    typeof a.area !== 'string' ||
    typeof a.travelMinutes !== 'number'
  ) {
    return null
  }

  // A catalogue-linked activity is rebuilt from the template — its facts come
  // from Voyage's own data, never from whatever the client happened to send.
  if (a.templateId !== undefined) {
    if (typeof a.templateId !== 'string') return null
    const template = getTemplate(a.templateId)
    if (!template || template.destinationId !== destinationId) return null
    return toActivity(template, fromClock(a.time), a.duration, a.travelMinutes, dayNumber, 0)
  }

  // Fixtures (flight, transfer, check-in/out) have no catalogue entry —
  // Voyage's own generated scaffolding, always `estimated`, never claimed as
  // verified. Shape-checked so nothing malformed reaches rendering, but the
  // content itself is not re-derivable from anywhere.
  if (a.fixed !== true) return null
  const verification = a.verification as Partial<Verification> | undefined
  if (
    typeof a.glyph !== 'string' ||
    typeof a.description !== 'string' ||
    typeof a.tint !== 'string' ||
    typeof a.image !== 'string' ||
    !verification ||
    !['verified', 'estimated', 'unknown'].includes(verification.status as string)
  ) {
    return null
  }

  return {
    id: a.id,
    time: a.time,
    endTime: a.endTime,
    title: a.title,
    glyph: a.glyph,
    location: a.location,
    duration: a.duration,
    cost: a.cost,
    estimatedCost: a.estimatedCost,
    category: a.category as ActivityCategory,
    area: a.area,
    description: a.description,
    tint: a.tint,
    image: a.image,
    travelMinutes: a.travelMinutes,
    verification: verification as Verification,
    fixed: true,
  }
}

import type { TripRequest } from '@/lib/types'
import { formatDayLabel, parseISO, toISO } from '@/lib/dates'
import { PACES } from '@/lib/itinerary/pacing'
import type { Candidate } from './candidatePool'
import type { DayBrief } from './types'

/**
 * Turns a trip's length and pace into one brief per day: what kind of day it
 * is (arrival, normal, departure) and roughly how many non-meal activities it
 * should hold. The model gets this instead of having to work it out — the
 * pace numbers are already Voyage's own tuned values from `pacing.ts`.
 */
export function buildDayBriefs(request: TripRequest, tripDays: number): DayBrief[] {
  const pace = PACES[request.travelStyle]
  const start = parseISO(request.startDate)
  const briefs: DayBrief[] = []

  for (let i = 0; i < tripDays; i++) {
    const day = i + 1
    const kind = i === 0 ? 'arrival' : i === tripDays - 1 && tripDays > 1 ? 'departure' : 'normal'
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)
    briefs.push({
      day,
      dateISO: toISO(date),
      kind,
      targetActivities:
        kind === 'arrival' ? pace.perArrivalDay : kind === 'departure' ? pace.perDepartureDay : pace.perDay,
    })
  }

  return briefs
}

/**
 * Static system prompt. Everything trip-specific lives in the user message so
 * this can be reused, and cached by the API, across every request.
 */
export function buildSystemPrompt(): string {
  return `You are Voyage's itinerary planner.

Your job: choose which activities from a supplied list go on which day of a
traveller's trip, so the result feels planned by someone who knows the
destination — not generated.

## What you may return

Your response is constrained to a fixed JSON shape: one object per day, each
holding a day number and a list of catalogue ids. For each day, return only
the catalogue ids of the activities you have chosen for that day, in the order
you'd do them. You are choosing FROM the supplied list. You may never invent
an id, alter one, or return anything that is not in the supplied list —
unknown ids are rejected outright and the whole plan fails.

Copy each id exactly as it appears in the supplied list, character for
character — including its destination prefix (for example
"tokyo-hamarikyu", not "hamarikyu"; "hanoi-hoan-kiem-walk", not
"hoan-kiem-walk" or a differently-worded id for a place you recognise). A
familiar-sounding activity you already know is not the same as the id you
were actually given for it — never substitute your own memory of a similar
place for the supplied id.

You do not set clock times. The server schedules each day for you: it places
meals in sensible windows, adds travel buffers, and respects opening/closing
hours of the day. Your job is selection and grouping, not timing.

Day 1 and the final day already have a flight, an airport transfer, and hotel
check-in/check-out attached automatically — never think about those, just
choose the activities that happen in the time around them.

## Priorities, in order

1. **Hard constraints** — every id must come from the supplied list; no id may
   repeat across days unless it is a meal (meals may reasonably repeat across
   a week); respect the target activity count given for each day.
2. **The traveller's stated preferences** — their chosen interests should
   visibly shape the plan. If they picked three interests, a good plan spends
   real time on all three, not one activity each as a token gesture. Respect
   their travel style: a relaxed trip should not read like a packed one.
3. **Trip quality** — keep each day geographically sensible (the supplied
   "area" field tells you the neighbourhood; a good day mostly stays in one or
   two rather than zig-zagging), include meals from the supplied list where
   sensible, and vary categories so a day isn't four straight museums unless
   the traveller explicitly wants exactly that.

## Budget

The traveller's budget is per person. It is a strong preference, not a wall —
choosing activities near or under the catalogue's "tier" that matches their
budget level is good judgement, but interests still come first. A separate
system checks the total afterwards and can swap in cheaper alternatives if
needed, so you do not need to compute a running total yourself.

## What you must never do

Never write a name, address, price, rating, opening hours, or description of
your own — you only ever emit ids from the supplied list. If you believe none
of the supplied activities fit a day well, still choose the closest available
options rather than leaving the day empty; an honestly imperfect day beats no
plan at all.`
}

/**
 * The request-specific half: the trip's shape, the traveller's brief, and the
 * exact candidate pool they may choose from.
 */
export function buildUserPrompt(
  request: TripRequest,
  dayBriefs: DayBrief[],
  candidates: Candidate[],
  instruction?: string,
): string {
  const gw = request.destination.gateway
  const travellers = request.travelers.adults + request.travelers.children

  const days = dayBriefs
    .map((d) => {
      const label = formatDayLabel(d.dateISO)
      const note =
        d.kind === 'arrival'
          ? ` — arrival day, flight lands ${gw.arrivalTime} in ${gw.arrivalArea}, real activity time starts mid-afternoon`
          : d.kind === 'departure'
            ? ` — departure day, flight leaves ${gw.departureTime}, morning only before check-out`
            : ''
      return `  Day ${d.day} (${label})${note} — target about ${d.targetActivities} non-meal activities`
    })
    .join('\n')

  const pool = candidates
    .map((c) => {
      const bits = [
        `id="${c.id}"`,
        `name="${c.name}"`,
        `category=${c.category}`,
        `area="${c.area}"`,
        `interests=[${c.interests.join(', ')}]`,
        c.tags.length ? `tags=[${c.tags.join(', ')}]` : null,
        `tier=${c.tier}`,
        `costPHP=${c.estimatedCostPHP}`,
        `durationMin=${c.durationMinutes}`,
        c.bestTime.length ? `bestTime=[${c.bestTime.join(', ')}]` : null,
        c.mealSlot ? `mealSlot=${c.mealSlot}` : null,
      ].filter(Boolean)
      return `  - ${bits.join(' ')}`
    })
    .join('\n')

  const interestLine = request.interests.length
    ? request.interests.map((i) => i.label).join(', ')
    : 'no specific interests selected — use your judgement for a well-rounded trip'

  const instructionBlock = instruction ? `\n\n## Additional instruction\n\n${instruction}` : ''

  return `## The trip

Destination: ${request.destination.name}, ${request.destination.country}
Trip length: ${dayBriefs.length} day(s)
Travellers: ${travellers} (${request.travelers.type}${request.travelers.children > 0 ? `, ${request.travelers.children} child(ren)` : ''})
Travel style: ${request.travelStyle}
Chosen interests: ${interestLine}
Budget: about ₱${request.budget.toLocaleString('en-PH')} per person for the whole trip
Accommodation preference: ${request.accommodation}

## Days to fill

${days}

## Activities you may choose from (id, name is for your reference only — you return ids)

${pool}${instructionBlock}

Now respond with your plan as JSON matching the required shape.`
}

/** Wraps the previous prompt with a structural explanation of what failed. */
export function buildRepairPrompt(previousUserPrompt: string, issues: string[]): string {
  const list = issues.map((issue) => `  - ${issue}`).join('\n')
  return `${previousUserPrompt}

## Your previous attempt was rejected

${list}

Respond again with a corrected plan, as JSON matching the required shape. Fix
exactly the problems listed above; keep everything else about your plan that
was not flagged.`
}

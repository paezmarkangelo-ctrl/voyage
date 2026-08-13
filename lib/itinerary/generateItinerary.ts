import type { Itinerary, ItineraryDay, TripRequest } from '@/lib/types'
import { activitiesFor } from '@/lib/data/activities'
import { daysBetween, formatDayLabel, parseISO, toISO } from '@/lib/dates'
import { rankActivities } from './activityMatcher'
import { createContext, describeDay, scheduleDay, type DayKind } from './scheduleActivities'
import { estimateBudget } from './budgetEstimator'
import { budgetStatusFor, fitToBudget } from './budgetFitter'

export type GenerateOptions = {
  /** Same request, different deterministic take. Bumped by "Regenerate". */
  variant?: number
}

export type ItineraryErrorCode =
  | 'NO_DESTINATION'
  | 'INVALID_DATES'
  | 'TRIP_TOO_LONG'
  | 'NO_ACTIVITIES'
  | 'NO_TRAVELLERS'
  | 'INVALID_BUDGET'

/** Carries a message that is safe to show a traveller. */
export class ItineraryError extends Error {
  code: ItineraryErrorCode
  constructor(code: ItineraryErrorCode, message: string) {
    super(message)
    this.name = 'ItineraryError'
    this.code = code
  }
}

export const MAX_TRIP_DAYS = 21

/** Words that read naturally after a place name. */
const TITLE_WORD: Record<string, string> = {
  food: 'Appetite',
  culture: 'Pilgrimage',
  history: 'Pilgrimage',
  nature: 'Escape',
  beaches: 'Escape',
  adventure: 'Escape',
  nightlife: 'Nights',
}

/**
 * Turns a validated request into a day-by-day plan.
 *
 * Deterministic: the same request and variant always produce the same
 * itinerary. No `Math.random()`, no `Date.now()` inside the planning itself.
 */
export function generateItinerary(
  request: TripRequest,
  options: GenerateOptions = {},
): Itinerary {
  const variant = options.variant ?? 0
  assertValid(request)

  const tripDays = Math.min(daysBetween(request.startDate, request.endDate) + 1, MAX_TRIP_DAYS)

  const ranked = rankActivities(request, variant)
  if (ranked.length === 0) {
    throw new ItineraryError(
      'NO_ACTIVITIES',
      `We don't have enough verified information to safely build a trip to ${request.destination.name} yet. Pick another destination, or try again later.`,
    )
  }

  const ctx = createContext(request, ranked, variant)
  const start = parseISO(request.startDate)
  const days: ItineraryDay[] = []

  for (let i = 0; i < tripDays; i++) {
    const dayNumber = i + 1
    const kind: DayKind =
      i === 0 ? 'arrival' : i === tripDays - 1 && tripDays > 1 ? 'departure' : 'normal'

    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)
    const dateISO = toISO(date)
    const activities = scheduleDay(dayNumber, kind, ctx)

    days.push({
      day: dayNumber,
      dateISO,
      date: formatDayLabel(dateISO),
      activities,
      ...describeDay(dayNumber, kind, activities, request),
    })
  }

  // The budget is a planning constraint, not a footnote. Trade expensive
  // choices down until the trip fits, or report honestly that it can't.
  const fitted = fitToBudget(days, request, variant)
  return finishItinerary(request, variant, fitted)
}

/**
 * Turns a fitted day-by-day plan into the `Itinerary` the UI renders — the
 * route, the title, the cost roll-up, the budget report. Both the
 * deterministic engine and the AI planner (`lib/ai/generateAIItinerary.ts`)
 * end here, so a trip looks and totals identically regardless of which one
 * built it.
 */
export function finishItinerary(
  request: TripRequest,
  variant: number,
  fitted: { days: ItineraryDay[]; swapped: number; removed: number },
): Itinerary {
  const planned = fitted.days
  const route = uniqueInOrder(planned.map((d) => d.city))
  const endISO = planned[planned.length - 1]?.dateISO ?? request.endDate

  return {
    id: `${request.destination.id}-${request.startDate}-${request.travelStyle}-v${variant}`,
    request,
    variant,
    destination: request.destination,
    startDate: request.startDate,
    endDate: endISO,
    title: buildTitle(request, planned),
    route,
    days: planned,
    estimatedCost: estimateBudget(planned, request),
    budget: budgetStatusFor(planned, request, fitted.swapped, fitted.removed),
    generatedAt: new Date().toISOString(),
  }
}

/** Throws an `ItineraryError` whose message can go straight on screen. */
export function assertValid(request: TripRequest) {
  if (!request.destination) {
    throw new ItineraryError('NO_DESTINATION', 'Pick a destination before building a trip.')
  }
  const span = daysBetween(request.startDate, request.endDate)
  if (Number.isNaN(span) || span < 1) {
    throw new ItineraryError('INVALID_DATES', 'Your return date needs to be after you leave.')
  }
  if (span + 1 > MAX_TRIP_DAYS) {
    throw new ItineraryError(
      'TRIP_TOO_LONG',
      `Voyage plans up to ${MAX_TRIP_DAYS} days at a time. Shorten the dates and we'll build the rest later.`,
    )
  }
  if (request.travelers.adults < 1) {
    throw new ItineraryError('NO_TRAVELLERS', 'A trip needs at least one adult traveller.')
  }
  if (!(request.budget > 0)) {
    throw new ItineraryError('INVALID_BUDGET', 'Set a budget above zero so we can price the days.')
  }
  if (activitiesFor(request.destination.id).length === 0) {
    throw new ItineraryError(
      'NO_ACTIVITIES',
      `We don't have enough verified information to safely build a trip to ${request.destination.name} yet. Pick another destination, or try again later.`,
    )
  }
}

/** True when the generator can plan for this destination. */
export function isPlannable(destinationId: string) {
  return activitiesFor(destinationId).length > 0
}

function buildTitle(request: TripRequest, days: ItineraryDay[]) {
  const counts = new Map<string, number>()
  for (const day of days) {
    for (const activity of day.activities) {
      if (!activity.templateId) continue
      for (const interest of request.interests) {
        if (activity.category.toLowerCase() === interest.id) {
          counts.set(interest.id, (counts.get(interest.id) ?? 0) + 1)
        }
      }
    }
  }

  let leading = request.interests[0]?.id
  let best = -1
  for (const [id, count] of counts) {
    if (count > best) {
      best = count
      leading = id
    }
  }

  const word = (leading && TITLE_WORD[leading]) || 'Adventure'
  return `Your ${request.destination.name} ${word}`
}

function uniqueInOrder<T>(values: T[]): T[] {
  const seen = new Set<T>()
  const out: T[] = []
  for (const value of values) {
    if (seen.has(value)) continue
    seen.add(value)
    out.push(value)
  }
  return out
}

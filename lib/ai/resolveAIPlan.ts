import type { ActivityTemplate, ItineraryDay, TripRequest } from '@/lib/types'
import { getTemplate } from '@/lib/data/activities'
import { scoreTemplate } from '@/lib/itinerary/activityMatcher'
import { createContext, describeDay, scheduleDay, type DayKind } from '@/lib/itinerary/scheduleActivities'
import { formatDayLabel, parseISO, toISO } from '@/lib/dates'
import type { AIPlan } from './types'

/**
 * Turns a validated `AIPlan` — day numbers and catalogue ids — into real
 * `ItineraryDay[]`, using the exact same clock-walking scheduler the
 * deterministic engine uses.
 *
 * The AI decided *what*; this decides *when*. For each day, `scheduleDay` is
 * handed a `ScheduleContext` whose ranked list is narrowed to only the
 * templates the model chose for that day — so arrival/departure fixtures,
 * meal-window placement, travel buffers, and the day's hard stop are all
 * still enforced by tested code, not by trusting the model's sense of time.
 * `targetOverride` tells it to attempt every non-meal id the model chose,
 * rather than the pace-derived count a freshly-ranked full catalogue would
 * use.
 *
 * By the time this runs, `validateAIPlan` has already confirmed every id
 * resolves and belongs to this destination — this function does not
 * re-validate, it schedules.
 */
export function resolveAIPlan(
  plan: AIPlan,
  request: TripRequest,
  variant: number,
  tripDays: number,
): ItineraryDay[] {
  const ctx = createContext(request, [], variant)
  const start = parseISO(request.startDate)
  const byDay = new Map(plan.days.map((d) => [d.day, d]))
  const days: ItineraryDay[] = []

  for (let i = 0; i < tripDays; i++) {
    const dayNumber = i + 1
    const kind: DayKind =
      i === 0 ? 'arrival' : i === tripDays - 1 && tripDays > 1 ? 'departure' : 'normal'

    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)
    const dateISO = toISO(date)

    const ids = uniqueInOrder(byDay.get(dayNumber)?.activityIds ?? [])
    const templates = ids
      .map((id) => getTemplate(id))
      .filter((t): t is ActivityTemplate => Boolean(t && t.destinationId === request.destination.id))

    ctx.ranked = templates.map((template) => scoreTemplate(template, request, variant))
    const target = templates.filter((t) => !t.mealSlot).length

    const activities = scheduleDay(dayNumber, kind, ctx, target)

    days.push({
      day: dayNumber,
      dateISO,
      date: formatDayLabel(dateISO),
      activities,
      ...describeDay(dayNumber, kind, activities, request),
    })
  }

  return days
}

function uniqueInOrder(values: string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const value of values) {
    if (seen.has(value)) continue
    seen.add(value)
    out.push(value)
  }
  return out
}

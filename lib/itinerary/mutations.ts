import type { Activity, ActivityTemplate, Itinerary, ItineraryDay } from '@/lib/types'
import { activitiesFor, getTemplate } from '@/lib/data/activities'
import { scoreTemplate, suitsPeriod } from './activityMatcher'
import { absoluteStart, budgetTierFor, fromClock, periodOf, tierRank, type Pace } from './pacing'
import { createContext, describeDay, kindOf, rescheduleDay, scheduleDay, toActivity } from './scheduleActivities'
import { estimateBudget } from './budgetEstimator'
import { budgetStatusFor } from './budgetFitter'

/**
 * Edits an existing itinerary in place of regenerating it.
 *
 * Every function here returns a new `Itinerary` — the day is re-laid on the
 * clock and the budget re-totalled, but no other day is touched. Removing one
 * museum should not rearrange your whole week.
 */

/** Templates that could stand in for an activity, best first. */
export function findAlternatives(
  itinerary: Itinerary,
  dayNumber: number,
  activityId: string,
  limit = 6,
): ActivityTemplate[] {
  const day = itinerary.days.find((d) => d.day === dayNumber)
  const target = day?.activities.find((a) => a.id === activityId)
  if (!day || !target || target.fixed) return []

  const original = getTemplate(target.templateId)
  const isMeal = Boolean(original?.mealSlot)
  const period = periodOf(fromClock(target.time))
  const budgetTier = budgetTierFor(itinerary.request.budget)
  const targetInterests = new Set(original?.interests ?? [])

  // A headline activity should not appear twice in one trip. Meals reasonably
  // repeat across a week, so they only need to be unique within the day.
  const usedInTrip = new Set(
    itinerary.days
      .flatMap((d) => d.activities)
      .map((a) => a.templateId)
      .filter((id): id is string => Boolean(id)),
  )
  const usedToday = new Set(
    day.activities.map((a) => a.templateId).filter((id): id is string => Boolean(id)),
  )

  const pool = activitiesFor(itinerary.request.destination.id)

  /**
   * Constraints are dropped one at a time rather than all at once, so the list
   * degrades from "ideal" to "workable" instead of to nothing. A packed week
   * can use most of a city's catalogue; an empty Replace panel is a worse
   * answer than one that repeats an activity from another day.
   */
  const shortlist = (level: 0 | 1 | 2) =>
    pool
      .filter((template) => {
        if (template.id === target.templateId) return false

        const used = isMeal || level === 2 ? usedToday : usedInTrip
        if (used.has(template.id)) return false

        // A dinner is replaced by a dinner; a museum by something else to do.
        if (isMeal) {
          if (template.mealSlot !== original?.mealSlot) return false
        } else {
          if (template.mealSlot) return false
          if (!suitsPeriod(template, period)) return false
          // Has to fit roughly where the old one sat.
          if (level === 0 && template.durationMinutes > target.duration + 60) return false
        }

        // Budget is a preference, not a wall.
        if (level > 0) return true
        return tierRank(template.tier) <= tierRank(budgetTier)
      })
      .map((template) => {
        const base = scoreTemplate(template, itinerary.request, itinerary.variant)
        const shared = template.interests.filter((i) => targetInterests.has(i)).length
        const sameArea = template.area === target.area ? 4 : 0
        return { template, score: base.score + shared * 8 + sameArea }
      })
      .sort((a, b) => b.score - a.score || a.template.id.localeCompare(b.template.id))

  const result =
    firstNonEmpty(shortlist(0), shortlist(1), shortlist(2)) ?? []

  return result.slice(0, limit).map((s) => s.template)
}

function firstNonEmpty<T>(...lists: T[][]): T[] | undefined {
  return lists.find((list) => list.length > 0)
}

export function replaceActivity(
  itinerary: Itinerary,
  dayNumber: number,
  activityId: string,
  templateId: string,
): Itinerary {
  const template = getTemplate(templateId)
  if (!template) return itinerary

  const days = itinerary.days.map((day) => {
    if (day.day !== dayNumber) return day
    const index = day.activities.findIndex((a) => a.id === activityId)
    if (index === -1 || day.activities[index].fixed) return day

    const previous = day.activities[index]
    const replacement: Activity = {
      ...toActivity(
        template,
        absoluteStart(previous),
        template.durationMinutes,
        previous.travelMinutes,
        dayNumber,
        index,
      ),
      // Keep the slot's identity stable so React doesn't remount the row.
      id: `${previous.id}~${template.id}`,
    }

    const activities = [...day.activities]
    activities[index] = replacement
    return rescheduleDay({ ...day, activities }, itinerary.request)
  })

  return withDays(itinerary, days)
}

export function removeActivity(
  itinerary: Itinerary,
  dayNumber: number,
  activityId: string,
): Itinerary {
  const days = itinerary.days.map((day) => {
    if (day.day !== dayNumber) return day
    const target = day.activities.find((a) => a.id === activityId)
    if (!target || target.fixed) return day
    const activities = day.activities.filter((a) => a.id !== activityId)
    return rescheduleDay({ ...day, activities }, itinerary.request)
  })

  return withDays(itinerary, days)
}

/**
 * Adds a catalogue activity to a day that doesn't currently have it.
 *
 * Unlike `replaceActivity`/`removeActivity`, which reposition activities
 * already laid out on the clock via `rescheduleDay`, inserting something new
 * has to go back through the real scheduler: `rebuildDay` hands `scheduleDay`
 * the day's current selections plus the new one and lets it re-lay the whole
 * day, so travel buffers, meal windows, and the day's fixtures are respected
 * exactly as they are for a freshly generated day.
 */
export function addActivity(itinerary: Itinerary, dayNumber: number, templateId: string): Itinerary {
  if (!getTemplate(templateId)) return itinerary
  const days = itinerary.days.map((day) =>
    day.day === dayNumber ? rebuildDay(itinerary, day, templateId) : day,
  )
  return withDays(itinerary, days)
}

/**
 * Re-lays the given days out under a different `dayStart`/`dayEnd` — the
 * mechanical translation of "nothing before 10am" or "wrap up by 9pm" — using
 * the day's own current selection of activities, unchanged. Days not listed
 * are returned untouched.
 */
export function applyPaceOverride(
  itinerary: Itinerary,
  dayNumbers: number[],
  paceOverride: Partial<Pace>,
): Itinerary {
  const target = new Set(dayNumbers)
  const days = itinerary.days.map((day) =>
    target.has(day.day) ? rebuildDay(itinerary, day, undefined, paceOverride) : day,
  )
  return withDays(itinerary, days)
}

/**
 * Re-lays one day out from its current set of chosen templates — optionally
 * adding one more, and/or under a modified pace — through the same
 * `scheduleDay` the deterministic engine and the AI planner both use.
 */
function rebuildDay(
  itinerary: Itinerary,
  day: ItineraryDay,
  extraTemplateId?: string,
  paceOverride?: Partial<Pace>,
): ItineraryDay {
  const existingIds = day.activities
    .filter((a) => !a.fixed && a.templateId)
    .map((a) => a.templateId as string)
  const ids = extraTemplateId ? [...existingIds, extraTemplateId] : existingIds
  const templates = ids
    .map((id) => getTemplate(id))
    .filter((t): t is ActivityTemplate => Boolean(t))

  const ctx = createContext(
    itinerary.request,
    templates.map((t) => scoreTemplate(t, itinerary.request, itinerary.variant)),
    itinerary.variant,
  )
  if (paceOverride) ctx.pace = { ...ctx.pace, ...paceOverride }

  const kind = kindOf(day)
  const target = templates.filter((t) => !t.mealSlot).length
  const activities = scheduleDay(day.day, kind, ctx, target)

  return { ...day, activities, ...describeDay(day.day, kind, activities, itinerary.request) }
}

/**
 * Re-totals after a manual edit.
 *
 * The budget status is recomputed but the fitter is deliberately **not** re-run:
 * if a traveller deliberately swaps in the tasting menu, Voyage tells them what
 * it costs rather than quietly swapping it back out. Automatic cost-cutting
 * belongs to generation; after that the plan is theirs. The swap and removal
 * counts carry over from that generation, since that is still what happened.
 */
function withDays(itinerary: Itinerary, days: Itinerary['days']): Itinerary {
  return {
    ...itinerary,
    days,
    route: uniqueInOrder(days.map((d) => d.city)),
    estimatedCost: estimateBudget(days, itinerary.request),
    budget: budgetStatusFor(
      days,
      itinerary.request,
      itinerary.budget.swapped,
      itinerary.budget.removed,
    ),
  }
}

/** Total scheduled activities, fixtures excluded — the number the UI counts. */
export function countActivities(itinerary: Itinerary) {
  return itinerary.days.reduce(
    (n, day) => n + day.activities.filter((a) => !a.fixed).length,
    0,
  )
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

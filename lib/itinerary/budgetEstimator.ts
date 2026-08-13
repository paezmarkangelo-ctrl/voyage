import type { Activity, BudgetBreakdown, ItineraryDay, TripRequest } from '@/lib/types'
import { getTemplate } from '@/lib/data/activities'
import {
  DAILY_FOOD,
  DAILY_TRANSPORT,
  accommodationTiers,
} from '@/lib/data/preferences'
import { budgetTierFor } from './pacing'

/**
 * Estimates what the trip costs the whole party.
 *
 * Everything is simulated: nightly rates come from the accommodation tier,
 * scaled by the destination's cost index, and daily allowances are set by the
 * traveller's own budget level. Activity costs are the real per-person figures
 * carried on each scheduled activity, so swapping an expensive dinner for a
 * cheap one genuinely lowers the total.
 *
 * ## Each line means one thing
 *
 * A scheduled meal used to be charged twice — once inside the `activities`
 * line and again through a flat daily food allowance — which inflated every
 * trip and made the food line unreadable. Now:
 *
 *  - **food** is the meals actually on the plan, plus an allowance for the meal
 *    slots the plan doesn't fill. Three slots a day; whatever isn't scheduled is
 *    still eaten somewhere.
 *  - **activities** is non-meal experiences only.
 *  - **transport** is the daily local allowance plus the airport transfers,
 *    which are travel and were previously counted as activities.
 *
 * Nothing here is a quoted price. See `docs/DATA-INTEGRITY.md`: these are
 * Voyage's own estimates and the UI always labels them as such.
 */

/** Meal slots in a day. Whatever the plan doesn't fill still gets eaten. */
const MEAL_SLOTS_PER_DAY = 3

export function estimateBudget(
  days: ItineraryDay[],
  request: TripRequest,
): BudgetBreakdown {
  const travellers = Math.max(1, request.travelers.adults + request.travelers.children)
  const nights = Math.max(0, days.length - 1)
  const index = request.destination.costIndex
  const tier = budgetTierFor(request.budget)

  const stay =
    accommodationTiers.find((t) => t.id === request.accommodation) ?? accommodationTiers[1]
  // Two to a room, and a child shares rather than taking their own.
  const rooms = Math.max(1, Math.ceil(travellers / 2))

  const all = days.flatMap((d) => d.activities)
  const scheduledMeals = all.filter(isMeal)

  // Meals we did not plan still have to be eaten somewhere.
  const unfilledSlots = Math.max(0, days.length * MEAL_SLOTS_PER_DAY - scheduledMeals.length)
  const perMealAllowance = DAILY_FOOD[tier] / MEAL_SLOTS_PER_DAY

  const accommodation = round(nights * stay.baseNightly * index * rooms)
  const food = round(
    (sum(scheduledMeals) + unfilledSlots * perMealAllowance * index) * travellers,
  )
  const activities = round(sum(all.filter((a) => !a.fixed && !isMeal(a))) * travellers)
  const transport = round(
    (days.length * DAILY_TRANSPORT[tier] * index + sum(all.filter((a) => a.fixed))) * travellers,
  )

  const total = accommodation + food + activities + transport
  const perPerson = round(total / travellers)

  return {
    accommodation,
    food,
    activities,
    transport,
    total,
    perPerson,
    target: request.budget,
    withinBudget: perPerson <= request.budget,
  }
}

/** A scheduled sit-down meal, as opposed to an experience or a fixture. */
export function isMeal(activity: Activity) {
  return !activity.fixed && Boolean(getTemplate(activity.templateId)?.mealSlot)
}

function sum(activities: Activity[]) {
  return activities.reduce((n, a) => n + a.estimatedCost, 0)
}

/** Estimates are not invoices — round them so they don't read as precise. */
function round(value: number) {
  return Math.round(value / 50) * 50
}

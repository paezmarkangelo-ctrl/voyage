import type {
  Activity,
  ActivityTemplate,
  BudgetStatus,
  ItineraryDay,
  TripRequest,
} from '@/lib/types'
import { activitiesFor, getTemplate } from '@/lib/data/activities'
import { accommodationTiers, DAILY_FOOD, DAILY_TRANSPORT } from '@/lib/data/preferences'
import { scoreTemplate, suitsPeriod } from './activityMatcher'
import { absoluteStart, budgetTierFor, fromClock, periodOf } from './pacing'
import { rescheduleDay, toActivity } from './scheduleActivities'
import { estimateBudget, isMeal } from './budgetEstimator'

/**
 * Brings a plan down to the traveller's budget by trading expensive choices
 * for cheaper ones — never by emptying the trip.
 *
 * ## Swap first, and almost always only swap
 *
 * Deleting an activity and swapping it for a free one save the same money, and
 * the swap leaves the traveller with something to do — so swapping is always
 * tried first and usually finishes the job on its own.
 *
 * It stops being enough in one situation: a packed week works through most of a
 * destination's catalogue, so there is no unused cheaper alternative left to
 * swap to. Only then does the fitter drop paid experiences, which is the
 * "fewer paid activities" lever, and it drops them under a hard floor of three
 * things to do per day. A cheap day still has to be a real day.
 *
 * ## What it protects
 *
 * The priority order is interests → feasibility → budget → pace, so cost
 * cutting is not allowed to erase what the traveller asked for. Candidates are
 * considered in three passes, and the fitter never drops the last activity
 * covering a chosen interest.
 *
 *  0. Alternatives matching at least as many chosen interests as the original.
 *  1. Alternatives still matching at least one chosen interest.
 *  2. Anything cheaper that fits the slot.
 *
 * It works down from the biggest saving, so the omakase counter goes before
 * anyone touches a ¥500 temple.
 *
 * Deterministic throughout: every comparison ends in an id tie-break, and each
 * swap strictly lowers the total, so the loop always terminates.
 */

/** Belt and braces. Each step reduces cost, so this is never reached in practice. */
const MAX_STEPS = 60

/** A replacement may run a little longer, but not enough to reshape the day. */
const DURATION_SLACK = 15

/**
 * The fewest real activities a day may be left with. Below this a day stops
 * reading as a plan, which is worse than being over budget and saying so.
 */
const MIN_ACTIVITIES_PER_DAY = 3

type Swap = {
  dayIndex: number
  activityIndex: number
  template: ActivityTemplate
  saving: number
  score: number
  pass: number
}

export function fitToBudget(
  days: ItineraryDay[],
  request: TripRequest,
  variant: number,
): { days: ItineraryDay[]; swapped: number; removed: number } {
  let current = days
  let swapped = 0
  let removed = 0

  const within = () => estimateBudget(current, request).withinBudget

  for (let i = 0; i < MAX_STEPS && !within(); i++) {
    const swap = bestSwap(current, request, variant)
    if (!swap) break
    current = applySwap(current, request, swap)
    swapped++
  }

  // Only once every cheaper alternative is spent — and only when thinning the
  // trip can actually get there. Gutting a plan for a budget it was never going
  // to meet costs the traveller their itinerary and saves them nothing; in that
  // case the trip stays whole and the status says plainly that it doesn't fit.
  if (!within() && irreducibleFloor(current, request) <= request.budget) {
    let trimmed = current
    let count = 0

    for (let i = 0; i < MAX_STEPS; i++) {
      if (estimateBudget(trimmed, request).withinBudget) break
      const target = mostExpendable(trimmed, request)
      if (!target) break
      trimmed = applyRemoval(trimmed, request, target)
      count++
    }

    // All or nothing. Thinning a trip and *still* missing the budget is the
    // worst of both outcomes — the traveller loses activities and gains
    // nothing — so the trimmed version is only kept if it actually arrives.
    if (estimateBudget(trimmed, request).withinBudget) {
      current = trimmed
      removed = count
    }
  }

  return { days: current, swapped, removed }
}

/**
 * What the trip costs with every paid experience gone: rooms, transport, and
 * the cheapest meals. Removal cannot beat this, so if it already exceeds the
 * budget there is nothing to be gained by dropping anything.
 */
function irreducibleFloor(days: ItineraryDay[], request: TripRequest): number {
  const cheapestMeal = new Map<string, number>()
  for (const template of activitiesFor(request.destination.id)) {
    if (!template.mealSlot) continue
    const seen = cheapestMeal.get(template.mealSlot)
    if (seen === undefined || template.estimatedCost < seen) {
      cheapestMeal.set(template.mealSlot, template.estimatedCost)
    }
  }

  const bare = days.map((day) => ({
    ...day,
    activities: day.activities.map((activity) => {
      if (activity.fixed) return activity
      const slot = getTemplate(activity.templateId)?.mealSlot
      if (!slot) return { ...activity, estimatedCost: 0 }
      return { ...activity, estimatedCost: cheapestMeal.get(slot) ?? activity.estimatedCost }
    }),
  }))

  return estimateBudget(bare, request).perPerson
}

// ------------------------------------------------------------ candidate search

function bestSwap(
  days: ItineraryDay[],
  request: TripRequest,
  variant: number,
): Swap | null {
  const pool = activitiesFor(request.destination.id)
  const usedInTrip = new Set(
    days.flatMap((d) => d.activities).map((a) => a.templateId).filter(Boolean) as string[],
  )
  const coverage = interestCoverage(days, request)

  const candidates: Swap[] = []

  days.forEach((day, dayIndex) => {
    const usedToday = new Set(
      day.activities.map((a) => a.templateId).filter(Boolean) as string[],
    )

    day.activities.forEach((activity, activityIndex) => {
      if (activity.fixed || activity.estimatedCost <= 0) return
      const original = getTemplate(activity.templateId)
      if (!original) return

      // Would this swap remove the last thing covering one of their interests?
      const orphans = original.interests.filter(
        (id) => coverage.get(id) === 1 && requestHas(request, id),
      )

      const meal = isMeal(activity)
      const period = periodOf(fromClock(activity.time))
      const originalMatches = matchCount(original, request)

      for (const template of pool) {
        if (template.id === original.id) continue
        if (template.estimatedCost >= activity.estimatedCost) continue

        if (meal) {
          if (template.mealSlot !== original.mealSlot) continue
          // Meals repeat across a week, so they only need to be unique today.
          if (usedToday.has(template.id)) continue
        } else {
          if (template.mealSlot) continue
          if (usedInTrip.has(template.id)) continue
          if (!suitsPeriod(template, period)) continue
          if (template.durationMinutes > activity.duration + DURATION_SLACK) continue
        }

        // Never let cost cutting delete an interest from the trip entirely.
        if (!orphans.every((id) => template.interests.includes(id))) continue

        const matches = matchCount(template, request)
        const pass = matches >= originalMatches ? 0 : matches > 0 ? 1 : 2

        candidates.push({
          dayIndex,
          activityIndex,
          template,
          saving: activity.estimatedCost - template.estimatedCost,
          score: scoreTemplate(template, request, variant).score,
          pass,
        })
      }
    })
  })

  if (candidates.length === 0) return null

  // Keep as much of the trip's character as possible: exhaust the swaps that
  // preserve the traveller's interests before considering the ones that don't.
  const bestPass = Math.min(...candidates.map((c) => c.pass))
  const tier = candidates.filter((c) => c.pass === bestPass)

  tier.sort(
    (a, b) =>
      b.saving - a.saving ||
      b.score - a.score ||
      a.template.id.localeCompare(b.template.id),
  )
  return tier[0]
}

function applySwap(
  days: ItineraryDay[],
  request: TripRequest,
  swap: Swap,
): ItineraryDay[] {
  return days.map((day, dayIndex) => {
    if (dayIndex !== swap.dayIndex) return day

    const previous = day.activities[swap.activityIndex]
    const replacement: Activity = {
      ...toActivity(
        swap.template,
        absoluteStart(previous),
        swap.template.durationMinutes,
        previous.travelMinutes,
        day.day,
        swap.activityIndex,
      ),
      // Keep the slot's identity stable so React doesn't remount the row.
      id: `${previous.id}~${swap.template.id}`,
    }

    const activities = [...day.activities]
    activities[swap.activityIndex] = replacement
    return rescheduleDay({ ...day, activities }, request)
  })
}

// -------------------------------------------------------------------- removal

type Slot = { dayIndex: number; activityIndex: number }

/**
 * The costliest paid experience the trip can afford to lose.
 *
 * Meals are never candidates: dropping one just moves its cost to the
 * unscheduled-meal allowance, so it saves little and leaves a day where the
 * traveller doesn't eat. Free activities are never candidates either — removing
 * them saves nothing and only makes the trip thinner.
 */
function mostExpendable(days: ItineraryDay[], request: TripRequest): Slot | null {
  const coverage = interestCoverage(days, request)
  const candidates: Array<Slot & { cost: number; id: string }> = []

  days.forEach((day, dayIndex) => {
    const real = day.activities.filter((a) => !a.fixed).length
    if (real <= MIN_ACTIVITIES_PER_DAY) return

    day.activities.forEach((activity, activityIndex) => {
      if (activity.fixed || activity.estimatedCost <= 0) return
      if (isMeal(activity)) return

      const template = getTemplate(activity.templateId)
      if (!template) return

      // Never drop the last thing covering one of their interests.
      const orphans = template.interests.filter(
        (id) => coverage.get(id) === 1 && requestHas(request, id),
      )
      if (orphans.length > 0) return

      candidates.push({ dayIndex, activityIndex, cost: activity.estimatedCost, id: activity.id })
    })
  })

  if (candidates.length === 0) return null
  candidates.sort((a, b) => b.cost - a.cost || a.id.localeCompare(b.id))
  const { dayIndex, activityIndex } = candidates[0]
  return { dayIndex, activityIndex }
}

function applyRemoval(
  days: ItineraryDay[],
  request: TripRequest,
  slot: Slot,
): ItineraryDay[] {
  return days.map((day, dayIndex) => {
    if (dayIndex !== slot.dayIndex) return day
    const activities = day.activities.filter((_, i) => i !== slot.activityIndex)
    return rescheduleDay({ ...day, activities }, request)
  })
}

// ------------------------------------------------------------------- reporting

export function budgetStatusFor(
  days: ItineraryDay[],
  request: TripRequest,
  swapped: number,
  removed: number,
): BudgetStatus {
  const cost = estimateBudget(days, request)

  return {
    status: cost.withinBudget ? 'within_budget' : 'over_budget',
    estimatedCost: cost.perPerson,
    targetBudget: cost.target,
    difference: Math.max(0, cost.perPerson - cost.target),
    unavoidable: unavoidableFloor(days, request),
    swapped,
    removed,
    suggestions: cost.withinBudget ? [] : suggestionsFor(days, request),
  }
}

/**
 * The cheapest per-person figure this shape of trip could reach: rooms,
 * transport, the cheapest meal available for each slot, and the cheapest
 * experiences the catalogue can supply.
 *
 * The last part matters. An earlier version assumed every experience could be
 * free, which is only true while the catalogue still has unused free entries —
 * a packed week uses most of a city, so the honest floor is the *N cheapest
 * distinct* activities for the N slots on the plan, not N zeroes. Overstating
 * the headroom would have made a genuinely impossible budget look achievable.
 */
function unavoidableFloor(days: ItineraryDay[], request: TripRequest): number {
  const pool = activitiesFor(request.destination.id)

  const cheapestMeal = new Map<string, number>()
  for (const template of pool) {
    if (!template.mealSlot) continue
    const seen = cheapestMeal.get(template.mealSlot)
    if (seen === undefined || template.estimatedCost < seen) {
      cheapestMeal.set(template.mealSlot, template.estimatedCost)
    }
  }

  // One distinct template per non-meal slot, cheapest first.
  const bench = pool
    .filter((t) => !t.mealSlot)
    .map((t) => t.estimatedCost)
    .sort((a, b) => a - b)
  let taken = 0

  const floorDays = days.map((day) => ({
    ...day,
    activities: day.activities.map((activity) => {
      if (activity.fixed) return activity
      const slot = getTemplate(activity.templateId)?.mealSlot
      if (slot) {
        return { ...activity, estimatedCost: cheapestMeal.get(slot) ?? activity.estimatedCost }
      }
      const cost = bench[taken] ?? activity.estimatedCost
      taken++
      return { ...activity, estimatedCost: cost }
    }),
  }))

  return estimateBudget(floorDays, request).perPerson
}

/**
 * Costed next steps, all derived from our own estimator. Nothing here is a
 * quoted price and nothing is invented — each figure is the arithmetic
 * difference the change would make.
 */
function suggestionsFor(days: ItineraryDay[], request: TripRequest): string[] {
  const out: string[] = []
  const travellers = Math.max(1, request.travelers.adults + request.travelers.children)

  // Accommodation — usually the largest single lever.
  const current = accommodationTiers.find((t) => t.id === request.accommodation)
  const cheaper = accommodationTiers
    .filter((t) => current && t.baseNightly < current.baseNightly)
    .sort((a, b) => b.baseNightly - a.baseNightly)[0]
  if (current && cheaper) {
    const nights = Math.max(0, days.length - 1)
    const rooms = Math.max(1, Math.ceil(travellers / 2))
    const saving = round(
      ((current.baseNightly - cheaper.baseNightly) *
        nights *
        request.destination.costIndex *
        rooms) /
        travellers,
    )
    if (saving > 0) {
      out.push(`Switch to ${cheaper.label.toLowerCase()} rooms — about ₱${fmt(saving)} each.`)
    }
  }

  // Paid experiences left on the plan after the fitter has done its work.
  const paid = estimateBudget(days, request).activities / travellers
  if (paid > 0) {
    out.push(`Drop the paid experiences still on the plan — about ₱${fmt(round(paid))} each.`)
  }

  // Length of the trip.
  if (days.length > 3) {
    const tier = budgetTierFor(request.budget)
    const index = request.destination.costIndex
    const perDay = round(
      (current?.baseNightly ?? 0) * index * Math.max(1, Math.ceil(travellers / 2)) / travellers +
        DAILY_FOOD[tier] * index +
        DAILY_TRANSPORT[tier] * index,
    )
    out.push(`Take a day off the trip — roughly ₱${fmt(perDay)} each per day.`)
  }

  if (out.length === 0) {
    out.push(`This trip does not fit ₱${fmt(request.budget)} each. Raise the budget to continue.`)
  }
  return out
}

// ----------------------------------------------------------------- small stuff

function interestCoverage(days: ItineraryDay[], request: TripRequest) {
  const counts = new Map<string, number>()
  for (const activity of days.flatMap((d) => d.activities)) {
    const template = getTemplate(activity.templateId)
    if (!template) continue
    for (const id of template.interests) {
      if (!requestHas(request, id)) continue
      counts.set(id, (counts.get(id) ?? 0) + 1)
    }
  }
  return counts
}

function requestHas(request: TripRequest, interestId: string) {
  return request.interests.some((i) => i.id === interestId)
}

function matchCount(template: ActivityTemplate, request: TripRequest) {
  return template.interests.filter((id) => requestHas(request, id)).length
}

function round(value: number) {
  return Math.round(value / 50) * 50
}

function fmt(value: number) {
  return value.toLocaleString('en-PH')
}

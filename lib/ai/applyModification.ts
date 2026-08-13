import type { Itinerary } from '@/lib/types'
import {
  addActivity,
  applyPaceOverride,
  fitToBudget,
  finishItinerary,
  fromClock,
  PACES,
  removeActivity,
  replaceActivity,
} from '@/lib/itinerary'
import type { Pace } from '@/lib/itinerary/pacing'
import type { ModificationPlan } from './modifyTypes'

export type ApplyResult =
  | { ok: true; itinerary: Itinerary; touchedDays: number[] }
  | { ok: false; issue: string }

/**
 * Turns a validated `ModificationPlan` into a candidate `Itinerary`, entirely
 * through the existing engine: `lib/itinerary/mutations.ts` for per-activity
 * operations, the real `fitToBudget()` for a budget constraint, and
 * `applyPaceOverride` (which re-lays a day through the real scheduler) for a
 * timing constraint. Nothing here invents a time, a cost, or a fact — every
 * value in the result traces back to a catalogue template or the tested
 * arithmetic in `budgetEstimator.ts`/`budgetFitter.ts`.
 *
 * Pure and side-effect free: the caller (`modifyItinerary.ts`) only commits
 * `result.itinerary` after this returns `ok: true`. `validateModificationPlan`
 * has already simulated every operation against the itinerary's real current
 * state, so the `activity_not_found` branches below are a defensive re-check,
 * not the primary gate — they should not be reachable in practice.
 */
export function applyModification(itinerary: Itinerary, plan: ModificationPlan): ApplyResult {
  let current = itinerary
  const touched = new Set<number>()

  for (const op of plan.operations) {
    switch (op.type) {
      case 'add_activity': {
        const next = addActivity(current, op.day, op.activityId)
        if (!wasScheduled(next, op.day, op.activityId)) return doesNotFit(op.activityId, op.day)
        current = next
        touched.add(op.day)
        break
      }
      case 'remove_activity': {
        const instanceId = findInstanceId(current, op.day, op.activityId)
        if (!instanceId) return notFound(op.activityId, op.day)
        current = removeActivity(current, op.day, instanceId)
        touched.add(op.day)
        break
      }
      case 'replace_activity': {
        const instanceId = findInstanceId(current, op.day, op.removeActivityId)
        if (!instanceId) return notFound(op.removeActivityId, op.day)
        current = replaceActivity(current, op.day, instanceId, op.addActivityId)
        touched.add(op.day)
        break
      }
      case 'move_activity': {
        touched.add(op.fromDay)
        touched.add(op.toDay)
        if (op.fromDay === op.toDay) break
        const instanceId = findInstanceId(current, op.fromDay, op.activityId)
        if (!instanceId) return notFound(op.activityId, op.fromDay)
        const withoutIt = removeActivity(current, op.fromDay, instanceId)
        const next = addActivity(withoutIt, op.toDay, op.activityId)
        if (!wasScheduled(next, op.toDay, op.activityId)) return doesNotFit(op.activityId, op.toDay)
        current = next
        break
      }
    }
  }

  const constraints = plan.constraints
  if (constraints?.notBeforeClock || constraints?.notAfterClock) {
    const scopedDays = plan.scope?.days?.length ? plan.scope.days : current.days.map((d) => d.day)
    const base = PACES[current.request.travelStyle]
    const override: Partial<Pace> = {}
    if (constraints.notBeforeClock) {
      override.dayStart = Math.max(base.dayStart, fromClock(constraints.notBeforeClock))
    }
    if (constraints.notAfterClock) {
      override.dayEnd = Math.min(base.dayEnd, fromClock(constraints.notAfterClock))
    }
    current = applyPaceOverride(current, scopedDays, override)
    for (const day of scopedDays) touched.add(day)
  }

  if (constraints?.budget !== undefined && constraints.budget !== current.request.budget) {
    const updatedRequest = { ...current.request, budget: constraints.budget }
    const fitted = fitToBudget(current.days, updatedRequest, current.variant)
    current = finishItinerary(updatedRequest, current.variant, fitted)
    // The fitter can trade activities on any day to reach a new budget, not
    // just the ones the operations above touched.
    for (const day of current.days) touched.add(day.day)
  }

  // A modification should never leave a day with nothing scheduled — that is
  // not "more relaxed", it is a broken day. `MIN_ACTIVITIES_PER_DAY` in
  // budgetFitter.ts applies the same floor when trimming for budget, but only
  // once every cheaper alternative is spent; here the bar is simply "not zero".
  for (const dayNumber of touched) {
    const day = current.days.find((d) => d.day === dayNumber)
    const real = day?.activities.filter((a) => !a.fixed).length ?? 0
    if (day && real === 0) {
      return {
        ok: false,
        issue: `Day ${dayNumber} would end up with nothing scheduled. Keep at least one activity there.`,
      }
    }
  }

  return { ok: true, itinerary: current, touchedDays: [...touched].sort((a, b) => a - b) }
}

function findInstanceId(itinerary: Itinerary, dayNumber: number, templateId: string): string | null {
  const day = itinerary.days.find((d) => d.day === dayNumber)
  const activity = day?.activities.find((a) => !a.fixed && a.templateId === templateId)
  return activity?.id ?? null
}

/**
 * `addActivity` reschedules the whole day through the real `scheduleDay`
 * candidate-picking loop (see `mutations.ts`), which — exactly like the
 * deterministic engine and the AI planner's own `resolveAIPlan` — only places
 * a candidate that actually fits the day's remaining time and time-of-day
 * window. Unlike `rescheduleDay` (used by remove/replace, which never drops
 * an activity it's given), that loop can end a day without everything it was
 * asked to place. Silently reporting success while the day is unchanged would
 * be exactly the kind of quiet no-op the brief's "atomic, or don't apply it
 * at all" principle rules out, so this is checked explicitly rather than
 * trusted.
 */
function wasScheduled(itinerary: Itinerary, day: number, templateId: string): boolean {
  return Boolean(
    itinerary.days.find((d) => d.day === day)?.activities.some((a) => !a.fixed && a.templateId === templateId),
  )
}

function notFound(activityId: string, day: number): ApplyResult {
  return { ok: false, issue: `"${activityId}" is not currently scheduled on day ${day}.` }
}

function doesNotFit(activityId: string, day: number): ApplyResult {
  return {
    ok: false,
    issue: `"${activityId}" doesn't fit on day ${day} — there's no time, or no matching time of day, left there. Try a different day, or remove something from day ${day} first.`,
  }
}

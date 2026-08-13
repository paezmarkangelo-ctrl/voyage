import type { ActivityTemplate, Itinerary } from '@/lib/types'
import { getTemplate } from '@/lib/data/activities'
import { BUDGET_MAX, BUDGET_MIN } from '@/lib/data/preferences'
import type {
  ModificationIssue,
  ModificationOperation,
  ModificationPlan,
  ModificationValidation,
} from './modifyTypes'

/**
 * The hard gate between what the model said and what Voyage will actually
 * apply. Mirrors `validateAIPlan.ts`'s rigor and issue-code style, but checks
 * a modification plan against the itinerary it would edit rather than a
 * whole-trip plan against an empty one — so "does this id already exist on
 * this day" and "is this id used somewhere else in the trip already" are
 * simulated by walking the operations in order against the itinerary's real
 * current state, the same order `applyModification.ts` will apply them in.
 *
 * A plan that fails any of these is never applied; it goes back to the model
 * for repair, exactly like plan generation.
 */

const CLOCK = /^([01]\d|2[0-3]):([0-5]\d)$/

export function validateModificationPlan(
  raw: unknown,
  itinerary: Itinerary,
): ModificationValidation {
  const shapeIssue = checkShape(raw)
  if (shapeIssue) return fail([shapeIssue])

  const plan = raw as ModificationPlan
  const issues: ModificationIssue[] = []
  const tripDays = itinerary.days.length
  const destinationId = itinerary.request.destination.id

  // A model that explains it can't help is not a malformed response — the
  // caller routes this straight to an "unsupported" outcome without ever
  // reaching apply. Nothing else here needs to run.
  if (typeof plan.unsupported === 'string' && plan.unsupported.trim()) {
    return { ok: true }
  }

  if (
    plan.operations.length === 0 &&
    !plan.constraints?.notBeforeClock &&
    !plan.constraints?.notAfterClock &&
    plan.constraints?.budget === undefined
  ) {
    return fail([
      {
        code: 'empty_plan',
        message:
          'The plan has no operations and no constraints, so nothing would change. Either propose concrete operations, a timing/budget constraint, or set "unsupported" if the request cannot be safely interpreted.',
      },
    ])
  }

  checkScopeRange(plan, tripDays, issues)

  const { templates, unknownIds, wrongDestinationIds } = resolveIds(plan, destinationId)
  if (unknownIds.length > 0) {
    issues.push({
      code: 'unknown_id',
      message: `These activity ids do not exist in the supplied lists: ${unknownIds.join(', ')}. Only use ids exactly as given.`,
    })
  }
  if (wrongDestinationIds.length > 0) {
    issues.push({
      code: 'wrong_destination',
      message: `These ids belong to a different destination, not ${itinerary.request.destination.name}: ${wrongDestinationIds.join(', ')}.`,
    })
  }

  // Everything past this point assumes ids resolved and days are in range —
  // simulating operations against garbage ids would just produce confusing,
  // compounding messages.
  if (issues.length === 0) {
    checkDayRange(plan, tripDays, issues)
  }
  if (issues.length === 0) {
    checkScopeConsistency(plan, issues)
  }
  if (issues.length === 0) {
    simulateOperations(plan, itinerary, templates, issues)
  }
  if (issues.length === 0) {
    checkConstraints(plan, issues)
  }

  return issues.length > 0 ? fail(issues) : { ok: true }
}

// ------------------------------------------------------------------- shape

function checkShape(raw: unknown): ModificationIssue | null {
  if (!raw || typeof raw !== 'object') {
    return { code: 'malformed', message: 'The response was not an object.' }
  }
  const operations = (raw as { operations?: unknown }).operations
  if (!Array.isArray(operations)) {
    return { code: 'malformed', message: 'The response is missing an "operations" array (it may be empty).' }
  }
  for (const op of operations) {
    if (!op || typeof op !== 'object' || typeof (op as { type?: unknown }).type !== 'string') {
      return { code: 'malformed', message: 'Every operation needs a "type" field.' }
    }
    const shapeError = checkOperationShape(op as Record<string, unknown>)
    if (shapeError) return shapeError
  }
  const scope = (raw as { scope?: unknown }).scope
  if (scope !== undefined) {
    if (
      !scope ||
      typeof scope !== 'object' ||
      !Array.isArray((scope as { days?: unknown }).days) ||
      !(scope as { days: unknown[] }).days.every((d) => typeof d === 'number')
    ) {
      return { code: 'malformed', message: 'scope.days must be an array of day numbers.' }
    }
  }
  const constraints = (raw as { constraints?: unknown }).constraints
  if (constraints !== undefined && (typeof constraints !== 'object' || constraints === null)) {
    return { code: 'malformed', message: 'constraints must be an object.' }
  }
  return null
}

function checkOperationShape(op: Record<string, unknown>): ModificationIssue | null {
  const isStr = (v: unknown) => typeof v === 'string' && v.length > 0
  const isInt = (v: unknown) => typeof v === 'number' && Number.isInteger(v)

  switch (op.type) {
    case 'add_activity':
      if (!isInt(op.day) || !isStr(op.activityId)) {
        return { code: 'malformed', message: 'add_activity needs a numeric "day" and a string "activityId".' }
      }
      return null
    case 'remove_activity':
      if (!isInt(op.day) || !isStr(op.activityId)) {
        return { code: 'malformed', message: 'remove_activity needs a numeric "day" and a string "activityId".' }
      }
      return null
    case 'replace_activity':
      if (!isInt(op.day) || !isStr(op.removeActivityId) || !isStr(op.addActivityId)) {
        return {
          code: 'malformed',
          message: 'replace_activity needs a numeric "day", "removeActivityId", and "addActivityId".',
        }
      }
      return null
    case 'move_activity':
      if (!isStr(op.activityId) || !isInt(op.fromDay) || !isInt(op.toDay)) {
        return {
          code: 'malformed',
          message: 'move_activity needs "activityId", numeric "fromDay", and numeric "toDay".',
        }
      }
      return null
    default:
      return {
        code: 'malformed',
        message: `Unknown operation type "${String(op.type)}". Use add_activity, remove_activity, replace_activity, or move_activity.`,
      }
  }
}

// ------------------------------------------------------------------- scope

function checkScopeRange(plan: ModificationPlan, tripDays: number, issues: ModificationIssue[]) {
  const days = plan.scope?.days ?? []
  const outOfRange = days.filter((d) => d < 1 || d > tripDays)
  if (outOfRange.length > 0) {
    issues.push({
      code: 'day_out_of_range',
      message: `scope.days contains day number(s) outside the trip's ${tripDays}-day length: ${outOfRange.join(', ')}.`,
    })
  }
}

function checkDayRange(plan: ModificationPlan, tripDays: number, issues: ModificationIssue[]) {
  const bad: number[] = []
  for (const op of plan.operations) {
    for (const day of operationDays(op)) {
      if (day < 1 || day > tripDays) bad.push(day)
    }
  }
  if (bad.length > 0) {
    issues.push({
      code: 'day_out_of_range',
      message: `Operation day number(s) outside the trip's ${tripDays}-day length: ${[...new Set(bad)].join(', ')}.`,
    })
  }
}

function checkScopeConsistency(plan: ModificationPlan, issues: ModificationIssue[]) {
  const scopeDays = plan.scope?.days
  if (!scopeDays || scopeDays.length === 0) return
  const scoped = new Set(scopeDays)
  const missing = new Set<number>()
  for (const op of plan.operations) {
    for (const day of operationDays(op)) {
      if (!scoped.has(day)) missing.add(day)
    }
  }
  if (missing.size > 0) {
    issues.push({
      code: 'scope_mismatch',
      message: `These operations touch day(s) not listed in scope.days: ${[...missing].join(', ')}. Add them to scope.days, or remove the operation.`,
    })
  }
}

function operationDays(op: ModificationOperation): number[] {
  switch (op.type) {
    case 'add_activity':
    case 'remove_activity':
    case 'replace_activity':
      return [op.day]
    case 'move_activity':
      return [op.fromDay, op.toDay]
  }
}

// ------------------------------------------------------------- id resolution

function resolveIds(plan: ModificationPlan, destinationId: string) {
  const ids = new Set<string>()
  for (const op of plan.operations) {
    switch (op.type) {
      case 'add_activity':
      case 'remove_activity':
        ids.add(op.activityId)
        break
      case 'replace_activity':
        ids.add(op.removeActivityId)
        ids.add(op.addActivityId)
        break
      case 'move_activity':
        ids.add(op.activityId)
        break
    }
  }

  const templates = new Map<string, ActivityTemplate>()
  const unknownIds: string[] = []
  const wrongDestinationIds: string[] = []

  for (const id of ids) {
    const template = getTemplate(id)
    if (!template) {
      unknownIds.push(id)
      continue
    }
    if (template.destinationId !== destinationId) {
      wrongDestinationIds.push(id)
      continue
    }
    templates.set(id, template)
  }

  return { templates, unknownIds, wrongDestinationIds }
}

// -------------------------------------------------------- operation simulation

/**
 * Walks the operations in the exact order `applyModification.ts` will apply
 * them, tracking which template id sits on which day so "already removed",
 * "already there", and "used elsewhere in the trip" are all checked against
 * the plan's actual cumulative effect — not just each operation in isolation.
 */
function simulateOperations(
  plan: ModificationPlan,
  itinerary: Itinerary,
  templates: Map<string, ActivityTemplate>,
  issues: ModificationIssue[],
) {
  const dayIds = new Map<number, Set<string>>()
  for (const day of itinerary.days) {
    dayIds.set(
      day.day,
      new Set(day.activities.filter((a) => !a.fixed && a.templateId).map((a) => a.templateId!)),
    )
  }
  const usedNonMeal = new Set<string>()
  for (const ids of dayIds.values()) {
    for (const id of ids) {
      if (!getTemplate(id)?.mealSlot) usedNonMeal.add(id)
    }
  }

  const isMeal = (id: string) => Boolean(templates.get(id)?.mealSlot)

  for (const op of plan.operations) {
    if (op.type === 'add_activity') {
      const onDay = dayIds.get(op.day)
      if (onDay?.has(op.activityId)) {
        issues.push(alreadyPresent(op.activityId, op.day))
        continue
      }
      if (!isMeal(op.activityId) && usedNonMeal.has(op.activityId)) {
        issues.push(duplicateActivity(op.activityId))
        continue
      }
      onDay?.add(op.activityId)
      if (!isMeal(op.activityId)) usedNonMeal.add(op.activityId)
    }

    if (op.type === 'remove_activity') {
      const onDay = dayIds.get(op.day)
      if (!onDay?.has(op.activityId)) {
        issues.push(notFound(op.activityId, op.day))
        continue
      }
      onDay.delete(op.activityId)
      if (!isMeal(op.activityId)) usedNonMeal.delete(op.activityId)
    }

    if (op.type === 'replace_activity') {
      const onDay = dayIds.get(op.day)
      if (!onDay?.has(op.removeActivityId)) {
        issues.push(notFound(op.removeActivityId, op.day))
        continue
      }
      if (op.addActivityId !== op.removeActivityId) {
        if (onDay.has(op.addActivityId)) {
          issues.push(alreadyPresent(op.addActivityId, op.day))
          continue
        }
        if (!isMeal(op.addActivityId) && usedNonMeal.has(op.addActivityId)) {
          issues.push(duplicateActivity(op.addActivityId))
          continue
        }
      }
      onDay.delete(op.removeActivityId)
      if (!isMeal(op.removeActivityId)) usedNonMeal.delete(op.removeActivityId)
      onDay.add(op.addActivityId)
      if (!isMeal(op.addActivityId)) usedNonMeal.add(op.addActivityId)
    }

    if (op.type === 'move_activity') {
      const fromSet = dayIds.get(op.fromDay)
      if (!fromSet?.has(op.activityId)) {
        issues.push(notFound(op.activityId, op.fromDay))
        continue
      }
      const toSet = dayIds.get(op.toDay)
      if (op.fromDay !== op.toDay && toSet?.has(op.activityId)) {
        issues.push(alreadyPresent(op.activityId, op.toDay))
        continue
      }
      fromSet.delete(op.activityId)
      toSet?.add(op.activityId)
    }
  }
}

function notFound(activityId: string, day: number): ModificationIssue {
  return {
    code: 'activity_not_found',
    message: `"${activityId}" is not currently scheduled on day ${day}, so it cannot be removed or replaced there.`,
  }
}

function alreadyPresent(activityId: string, day: number): ModificationIssue {
  return {
    code: 'already_present',
    message: `"${activityId}" is already scheduled on day ${day}.`,
  }
}

function duplicateActivity(activityId: string): ModificationIssue {
  return {
    code: 'duplicate_activity',
    message: `"${activityId}" is already used elsewhere in the trip. Each headline activity may only appear once; meals may repeat.`,
  }
}

// -------------------------------------------------------------- constraints

function checkConstraints(plan: ModificationPlan, issues: ModificationIssue[]) {
  const c = plan.constraints
  if (!c) return

  const before = c.notBeforeClock ? parseClock(c.notBeforeClock) : null
  const after = c.notAfterClock ? parseClock(c.notAfterClock) : null

  if (c.notBeforeClock && before === null) {
    issues.push({
      code: 'bad_constraint',
      message: `constraints.notBeforeClock "${c.notBeforeClock}" is not a valid 24h "HH:MM" time.`,
    })
  }
  if (c.notAfterClock && after === null) {
    issues.push({
      code: 'bad_constraint',
      message: `constraints.notAfterClock "${c.notAfterClock}" is not a valid 24h "HH:MM" time.`,
    })
  }
  if (before !== null && after !== null && before >= after) {
    issues.push({
      code: 'bad_constraint',
      message: 'constraints.notBeforeClock must be earlier than constraints.notAfterClock.',
    })
  }
  if (c.budget !== undefined) {
    if (!Number.isFinite(c.budget) || c.budget < BUDGET_MIN || c.budget > BUDGET_MAX) {
      issues.push({
        code: 'bad_constraint',
        message: `constraints.budget must be between ₱${BUDGET_MIN.toLocaleString('en-PH')} and ₱${BUDGET_MAX.toLocaleString('en-PH')} per person.`,
      })
    }
  }
}

function parseClock(clock: string): number | null {
  const match = CLOCK.exec(clock)
  if (!match) return null
  return Number(match[1]) * 60 + Number(match[2])
}

// ------------------------------------------------------------------- helpers

function fail(issues: ModificationIssue[]): ModificationValidation {
  return { ok: false, issues }
}

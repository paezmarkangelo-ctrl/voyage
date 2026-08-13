import type { TripRequest } from '@/lib/types'
import { getTemplate } from '@/lib/data/activities'
import type { AIPlan, DayBrief, ValidationIssue, ValidationResult } from './types'

/**
 * The hard gate between what the model said and what Voyage will actually
 * build. Nothing here is advisory — a plan that fails any of these does not
 * get scheduled; it goes back for repair, and after two failed repairs the
 * request falls back to the deterministic engine. See
 * `docs/DATA-INTEGRITY.md` §8.
 *
 * A few things this file does *not* check, deliberately: chronology, overlap,
 * and per-activity duration fit. The model never returns clock times —
 * `resolveAIPlan.ts` schedules the ids it approves here through the same
 * tested clock-walker the deterministic engine uses, so those properties hold
 * *by construction* rather than by inspecting the model's arithmetic.
 */

/** How far a day's activity count may drift from its pace target before it reads as a mismatch. */
const PACE_TOLERANCE = 2

export function validateAIPlan(
  raw: unknown,
  request: TripRequest,
  tripDays: number,
  dayBriefs: DayBrief[],
): ValidationResult {
  const shapeIssue = checkShape(raw)
  if (shapeIssue) return fail([shapeIssue])

  const plan = raw as AIPlan
  const issues: ValidationIssue[] = []

  checkDayCoverage(plan, tripDays, issues)
  const { unknownIds, wrongDestinationIds, resolvedByDay } = resolveIds(plan, request)

  if (unknownIds.length > 0) {
    issues.push({
      code: 'unknown_id',
      message: `These activity ids do not exist in the supplied list: ${unknownIds.join(', ')}. Only use ids exactly as given.`,
    })
  }
  if (wrongDestinationIds.length > 0) {
    issues.push({
      code: 'wrong_destination',
      message: `These ids belong to a different destination, not ${request.destination.name}: ${wrongDestinationIds.join(', ')}.`,
    })
  }

  // Everything past this point assumes ids actually resolved to this
  // destination's catalogue — checking duplicates/pace/interests against
  // garbage ids would just produce confusing, compounding error messages.
  if (issues.length === 0) {
    checkDuplicates(resolvedByDay, issues)
    checkPace(resolvedByDay, dayBriefs, issues)
    checkInterests(resolvedByDay, request, issues)
  }

  return issues.length > 0 ? fail(issues) : { ok: true }
}

// ------------------------------------------------------------------- shape

function checkShape(raw: unknown): ValidationIssue | null {
  if (!raw || typeof raw !== 'object') {
    return { code: 'malformed', message: 'The response was not an object with a "days" array.' }
  }
  const days = (raw as { days?: unknown }).days
  if (!Array.isArray(days)) {
    return { code: 'malformed', message: 'The response is missing a "days" array.' }
  }
  for (const entry of days) {
    if (
      !entry ||
      typeof entry !== 'object' ||
      typeof (entry as { day?: unknown }).day !== 'number' ||
      !Array.isArray((entry as { activityIds?: unknown }).activityIds) ||
      !(entry as { activityIds: unknown[] }).activityIds.every((id) => typeof id === 'string')
    ) {
      return {
        code: 'malformed',
        message: 'Each day must be { day: number, activityIds: string[] }.',
      }
    }
  }
  return null
}

// -------------------------------------------------------------- day coverage

function checkDayCoverage(plan: AIPlan, tripDays: number, issues: ValidationIssue[]) {
  const seen = new Map<number, number>()
  for (const d of plan.days) seen.set(d.day, (seen.get(d.day) ?? 0) + 1)

  const duplicated = [...seen.entries()].filter(([, count]) => count > 1).map(([day]) => day)
  if (duplicated.length > 0) {
    issues.push({
      code: 'duplicate_day',
      message: `Day number(s) appear more than once: ${duplicated.join(', ')}. Each day should appear exactly once.`,
    })
  }

  const outOfRange = plan.days.map((d) => d.day).filter((day) => day < 1 || day > tripDays)
  if (outOfRange.length > 0) {
    issues.push({
      code: 'day_out_of_range',
      message: `Day number(s) outside the trip's ${tripDays}-day length: ${outOfRange.join(', ')}.`,
    })
  }

  const missing: number[] = []
  for (let day = 1; day <= tripDays; day++) {
    if (!seen.has(day)) missing.push(day)
  }
  if (missing.length > 0) {
    issues.push({
      code: 'missing_day',
      message: `These day numbers are missing entirely: ${missing.join(', ')}. Every day from 1 to ${tripDays} needs an entry, even if activityIds is short.`,
    })
  }
}

// ------------------------------------------------------------- id resolution

type ResolvedDay = { day: number; mealIds: string[]; majorIds: string[] }

function resolveIds(plan: AIPlan, request: TripRequest) {
  const unknownIds = new Set<string>()
  const wrongDestinationIds = new Set<string>()
  const resolvedByDay: ResolvedDay[] = []

  for (const entry of plan.days) {
    const mealIds: string[] = []
    const majorIds: string[] = []

    for (const id of entry.activityIds) {
      const template = getTemplate(id)
      if (!template) {
        unknownIds.add(id)
        continue
      }
      if (template.destinationId !== request.destination.id) {
        wrongDestinationIds.add(id)
        continue
      }
      if (template.mealSlot) mealIds.push(id)
      else majorIds.push(id)
    }

    resolvedByDay.push({ day: entry.day, mealIds, majorIds })
  }

  return {
    unknownIds: [...unknownIds],
    wrongDestinationIds: [...wrongDestinationIds],
    resolvedByDay,
  }
}

// -------------------------------------------------------------- duplicates

function checkDuplicates(resolvedByDay: ResolvedDay[], issues: ValidationIssue[]) {
  const seen = new Map<string, number>()
  for (const day of resolvedByDay) {
    for (const id of day.majorIds) seen.set(id, (seen.get(id) ?? 0) + 1)
  }
  const duplicated = [...seen.entries()].filter(([, count]) => count > 1).map(([id]) => id)
  if (duplicated.length > 0) {
    issues.push({
      code: 'duplicate_activity',
      message: `These non-meal activities are used on more than one day: ${duplicated.join(', ')}. Each headline activity may only appear once in the whole trip; meals may repeat.`,
    })
  }
}

// -------------------------------------------------------------------- pace

function checkPace(resolvedByDay: ResolvedDay[], dayBriefs: DayBrief[], issues: ValidationIssue[]) {
  const briefByDay = new Map(dayBriefs.map((b) => [b.day, b]))
  const offenders: string[] = []

  for (const day of resolvedByDay) {
    const brief = briefByDay.get(day.day)
    if (!brief) continue
    const drift = Math.abs(day.majorIds.length - brief.targetActivities)
    if (drift > PACE_TOLERANCE) {
      offenders.push(`day ${day.day} has ${day.majorIds.length}, target is about ${brief.targetActivities}`)
    }
  }

  if (offenders.length > 0) {
    issues.push({
      code: 'pace_mismatch',
      message: `Activity counts don't match the traveller's pace: ${offenders.join('; ')}.`,
    })
  }
}

// -------------------------------------------------------------- interests

function checkInterests(
  resolvedByDay: ResolvedDay[],
  request: TripRequest,
  issues: ValidationIssue[],
) {
  const chosenIds = request.interests.map((i) => i.id)
  if (chosenIds.length === 0) return

  const covered = new Set<string>()
  for (const day of resolvedByDay) {
    for (const id of [...day.majorIds, ...day.mealIds]) {
      const template = getTemplate(id)
      if (!template) continue
      for (const interest of template.interests) covered.add(interest)
    }
  }

  const missing = chosenIds.filter((id) => !covered.has(id))
  if (missing.length > 0) {
    issues.push({
      code: 'interest_unrepresented',
      message: `The traveller chose these interests but nothing in the plan covers them: ${missing.join(', ')}. Include at least one activity for each.`,
    })
  }
}

// ------------------------------------------------------------------- helpers

function fail(issues: ValidationIssue[]): ValidationResult {
  return { ok: false, issues }
}

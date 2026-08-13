import type { ItineraryDay, TripRequest } from '@/lib/types'

/**
 * The only shape the model is ever allowed to return: a day number and a list
 * of catalogue ids. No name, no address, no price — see
 * `docs/DATA-INTEGRITY.md` §8. `resolveAIPlan` is the only place an id becomes
 * a real `Activity`, and it always goes through `getTemplate`.
 */
export type AIDayPlan = {
  day: number
  activityIds: string[]
}

export type AIPlan = {
  days: AIDayPlan[]
}

export type ValidationIssue = {
  code: string
  message: string
}

export type ValidationResult = { ok: true } | { ok: false; issues: ValidationIssue[] }

export type AIFailureReason =
  | 'no_api_key'
  | 'request_failed'
  | 'timeout'
  | 'invalid_response'
  | 'validation_failed'

export type AIFailure = {
  reason: AIFailureReason
  detail: string
}

export type AIGenerationOutcome =
  | { ok: true; itinerary: import('@/lib/types').Itinerary }
  | { ok: false; failure: AIFailure }

/** What a day needs to look like before the model is asked to fill it in. */
export type DayBrief = {
  day: number
  dateISO: string
  kind: 'arrival' | 'normal' | 'departure'
  /** How many non-meal activities this day should aim for, at the chosen pace. */
  targetActivities: number
}

export type PlanningContext = {
  request: TripRequest
  tripDays: number
  days: DayBrief[]
}

export type { ItineraryDay }

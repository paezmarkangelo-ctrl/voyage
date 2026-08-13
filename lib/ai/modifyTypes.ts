import type { Itinerary } from '@/lib/types'

/**
 * The structured contract for Phase 4's conversational editing — see
 * `docs/DATA-INTEGRITY.md` §8 and `lib/ai/validateModificationPlan.ts`.
 *
 * Gemini never touches the `Itinerary` object directly. It returns this small
 * shape instead: which days are in scope, a short list of catalogue-id
 * operations, and up to two mechanical constraints. `applyModification.ts` is
 * the only place any of this becomes a real schedule change, always by
 * reusing the existing scheduler and budget fitter — never by the model
 * inventing a time, a price, or a fact.
 *
 * Deliberately not modelled as operations: `change_pace`, `change_day_constraint`,
 * and `change_preference` from the brief's suggested operation list. A "make
 * this day more relaxed" request already has an exact mechanical translation
 * (fewer `remove_activity` operations on that day, chosen by the model from
 * what's actually scheduled there); a "nothing before 10am" or "under ₱45,000"
 * request maps onto the scheduler's own `dayStart`/`dayEnd` and the existing
 * `fitToBudget()` rather than needing a bespoke operation type. Folding them
 * into `constraints` keeps every one of them backed by a real engine primitive
 * instead of an operation type nothing downstream can execute.
 */

export type AddActivityOp = { type: 'add_activity'; day: number; activityId: string }
export type RemoveActivityOp = { type: 'remove_activity'; day: number; activityId: string }
export type ReplaceActivityOp = {
  type: 'replace_activity'
  day: number
  removeActivityId: string
  addActivityId: string
}
export type MoveActivityOp = {
  type: 'move_activity'
  activityId: string
  fromDay: number
  toDay: number
}

export type ModificationOperation =
  | AddActivityOp
  | RemoveActivityOp
  | ReplaceActivityOp
  | MoveActivityOp

export type ModificationConstraints = {
  /** No scheduled activity should start before this 24h clock time, e.g. "10:00". */
  notBeforeClock?: string
  /** No scheduled activity should still be running after this 24h clock time. */
  notAfterClock?: string
  /** A new per-person PHP target. Applied through the real `fitToBudget()`, never claimed directly. */
  budget?: number
}

export type ModificationPlan = {
  /** Which days this request concerns. Every operation's day must be a member. */
  scope?: { days: number[] }
  operations: ModificationOperation[]
  constraints?: ModificationConstraints
  /**
   * Set instead of operations/constraints when the request cannot be safely
   * interpreted or satisfied from the catalogue — see `docs/DATA-INTEGRITY.md`
   * §11. Voyage never shows this text verbatim (see `modifyItinerary.ts`); its
   * presence alone is what routes the outcome to `reason: 'unsupported'`.
   */
  unsupported?: string
}

export type ModificationIssue = { code: string; message: string }
export type ModificationValidation =
  | { ok: true }
  | { ok: false; issues: ModificationIssue[] }

export type ModificationFailureReason =
  | 'no_api_key'
  | 'request_failed'
  | 'timeout'
  | 'invalid_response'
  | 'validation_failed'
  | 'unsupported'

export type ModificationFailure = {
  reason: ModificationFailureReason
  detail: string
}

export type ModificationOutcome =
  | {
      ok: true
      itinerary: Itinerary
      /** Plain-language confirmation built from the real before/after diff — never model prose. */
      summary: string
    }
  | { ok: false; failure: ModificationFailure }

import type { TripRequest } from '@/lib/types'
import { daysBetween } from '@/lib/dates'
import { assertValid, finishItinerary, ItineraryError, MAX_TRIP_DAYS } from '@/lib/itinerary'
import { fitToBudget } from '@/lib/itinerary/budgetFitter'
import { buildCandidatePool } from './candidatePool'
import { buildDayBriefs, buildRepairPrompt, buildSystemPrompt, buildUserPrompt } from './itineraryPrompt'
import { AI_PLAN_JSON_SCHEMA } from './itinerarySchema'
import { planWithProviders, type PlanAttempt } from './planWithProviders'
import type { ProviderName } from './providers/types'
import { resolveProviders } from './providerRouter'
import { resolveAIPlan } from './resolveAIPlan'
import { validateAIPlan } from './validateAIPlan'
import type { AIFailureReason, AIGenerationOutcome, AIPlan } from './types'

/**
 * The AI planning path. Never called from a component — this only ever runs
 * server-side, inside `app/api/generate-itinerary/route.ts`.
 *
 * Phase 4.1: the provider is no longer hardcoded to Gemini. `planWithProviders`
 * tries each configured provider in order (`AI_PROVIDER_ORDER`, default
 * openai-oauth → openrouter → gemini) — see `providerRouter.ts`. Everything
 * past that point is completely provider-agnostic and unchanged from Phase 3:
 * the same `validateAIPlan`, the same `resolveAIPlan` (which schedules
 * through the real deterministic scheduler), the same `fitToBudget`.
 *
 * `AIGenerationOutcome` is always a plain success/failure value, never a
 * thrown error for the "AI didn't work out" case — a missing key, a timed-out
 * request, or a plan that never passes validation are all expected, routine
 * outcomes the caller falls back from. A thrown error here means something
 * actually broke, not that the AI declined to produce a usable plan.
 */

const MAX_REPAIRS = 2

export async function generateAIItinerary(
  request: TripRequest,
  options: { variant?: number; instruction?: string; requestId?: string } = {},
): Promise<AIGenerationOutcome> {
  // Diagnostic-only (not used for any decision) — lets every log line for one
  // request be found by grepping a single id, instead of guessing which
  // interleaved "provider=..." lines belong together when requests overlap.
  // Self-generated when the caller doesn't supply one (tests, scripts) so
  // this function's own logs are always traceable on their own.
  const requestId = options.requestId ?? shortId()

  try {
    assertValid(request)
  } catch (error) {
    const message = error instanceof ItineraryError ? error.message : 'Invalid trip request.'
    return { ok: false, failure: { reason: 'validation_failed', detail: message } }
  }

  const variant = options.variant ?? 0
  const tripDays = Math.min(daysBetween(request.startDate, request.endDate) + 1, MAX_TRIP_DAYS)
  const dayBriefs = buildDayBriefs(request, tripDays)
  const { candidates } = buildCandidatePool(request, variant)

  log(requestId, 'destination', request.destination.name, '· days', tripDays, '· candidates', candidates.length)

  const system = buildSystemPrompt()
  const initialUserPrompt = buildUserPrompt(request, dayBriefs, candidates, options.instruction)

  const result = await planWithProviders({
    providers: resolveProviders(),
    system,
    initialUserPrompt,
    jsonSchema: AI_PLAN_JSON_SCHEMA,
    maxRepairs: MAX_REPAIRS,
    validate: (raw) => validateAIPlan(raw, request, tripDays, dayBriefs),
    buildRepairPrompt,
    log: (provider, ...parts) => log(requestId, `provider=${provider}`, ...parts),
  })

  if (!result.ok) {
    return { ok: false, failure: classifyFailure(result.attempts) }
  }

  const days = resolveAIPlan(result.data as AIPlan, request, variant, tripDays)
  const fitted = fitToBudget(days, request, variant)
  log(requestId, `provider=${result.provider}`, 'budget fit · swapped', fitted.swapped, '· removed', fitted.removed)
  return { ok: true, itinerary: finishItinerary(request, variant, fitted) }
}

/**
 * Folds the router's per-provider attempt log down to the same outer
 * `AIFailureReason` the rest of the app (the route, the UI's fallback note)
 * has always understood — see `docs/DATA-INTEGRITY.md` and
 * `providers/types.ts`'s doc comment. Keeps every existing caller and test
 * (`route.ts`, `TripSidebar`, `check:ai`) unchanged: when nothing was even
 * configured, this still reports `no_api_key`, exactly as it always has.
 */
function classifyFailure(attempts: PlanAttempt[]): { reason: AIFailureReason; detail: string } {
  const real = attempts.filter((a) => a.reason !== 'unavailable')
  if (real.length === 0) {
    return { reason: 'no_api_key', detail: 'No AI provider is configured or available.' }
  }

  const last = real[real.length - 1]
  const providers = attemptedProviderList(attempts)
  switch (last.reason) {
    case 'timeout':
      return { reason: 'timeout', detail: 'The AI planner took too long to respond.' }
    case 'invalid_response':
      return { reason: 'invalid_response', detail: 'The AI planner never returned a parseable plan.' }
    case 'repair_exhausted':
    case 'validation_failed':
      return {
        reason: 'validation_failed',
        detail: `AI plan failed validation after ${MAX_REPAIRS} repair attempt(s) across ${providers}.`,
      }
    default:
      return { reason: 'request_failed', detail: `The AI planner could not be reached (tried ${providers}).` }
  }
}

function attemptedProviderList(attempts: PlanAttempt[]): string {
  return [...new Set(attempts.map((a) => a.provider as ProviderName))].join(', ') || 'no provider'
}

function log(requestId: string, ...parts: unknown[]) {
  console.log('[Voyage AI]', `request=${requestId}`, ...parts)
}

/** Short and grep-friendly, not cryptographically unique — dev-log correlation only. */
function shortId(): string {
  return Math.random().toString(36).slice(2, 8)
}

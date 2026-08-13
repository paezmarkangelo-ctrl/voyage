import type { Itinerary } from '@/lib/types'
import { applyModification } from './applyModification'
import { buildConfirmationSummary } from './buildConfirmationSummary'
import { buildCandidatePool } from './candidatePool'
import {
  buildModificationRepairPrompt,
  buildModificationSystemPrompt,
  buildModificationUserPrompt,
} from './modificationPrompt'
import { MODIFICATION_JSON_SCHEMA } from './modificationSchema'
import type { ModificationFailureReason, ModificationOutcome, ModificationPlan } from './modifyTypes'
import { planWithProviders, type PlanAttempt } from './planWithProviders'
import type { ProviderName } from './providers/types'
import { resolveProviders } from './providerRouter'
import { validateModificationPlan } from './validateModificationPlan'

/**
 * Phase 4's "talk to your itinerary" seam. Never called from a component —
 * this only ever runs server-side, inside `app/api/modify-itinerary/route.ts`.
 *
 * Deliberately its own pipeline rather than a call into `generateAIItinerary`
 * with an extra instruction string (which is what this file did through
 * Phase 3.1): a modification needs a different contract entirely — a small
 * set of operations against the *existing* plan, not a full day-by-day
 * rebuild — so that unaffected days are provably untouched rather than
 * merely "hopefully similar". See `lib/ai/modifyTypes.ts` for why.
 *
 * Phase 4.1: provider-agnostic via `planWithProviders`, same as generation —
 * see `generateAIItinerary.ts`. A wrinkle unique to modification: whether a
 * plan is *acceptable* depends on more than shape — `applyModification` also
 * has to succeed (an activity might validate but still not fit the day), so
 * the `validate` callback below runs both, and a same-provider repair
 * attempt can be triggered by either one.
 */

const MAX_REPAIRS = 2
const MAX_INSTRUCTION_LENGTH = 300

export async function modifyItinerary(
  itinerary: Itinerary,
  instruction: string,
): Promise<ModificationOutcome> {
  const trimmed = instruction.replace(/[\r\n\t]+/g, ' ').trim().slice(0, MAX_INSTRUCTION_LENGTH)
  if (!trimmed) {
    return {
      ok: false,
      failure: { reason: 'validation_failed', detail: 'No instruction was given.' },
    }
  }

  const { candidates } = buildCandidatePool(itinerary.request, itinerary.variant)
  log('destination', itinerary.request.destination.name, '· days', itinerary.days.length)

  const system = buildModificationSystemPrompt()
  const initialUserPrompt = buildModificationUserPrompt(itinerary, candidates, trimmed)

  const result = await planWithProviders({
    providers: resolveProviders(),
    system,
    initialUserPrompt,
    jsonSchema: MODIFICATION_JSON_SCHEMA,
    maxRepairs: MAX_REPAIRS,
    validate: (raw) => {
      const structural = validateModificationPlan(raw, itinerary)
      if (!structural.ok) return structural

      const plan = raw as ModificationPlan
      if (typeof plan.unsupported === 'string' && plan.unsupported.trim()) {
        return { ok: true } // handled after the router returns, see below
      }

      const applied = applyModification(itinerary, plan)
      if (!applied.ok) {
        return { ok: false, issues: [{ code: 'apply_failed', message: applied.issue }] }
      }
      return { ok: true }
    },
    buildRepairPrompt: buildModificationRepairPrompt,
    log: (provider, ...parts) => log(`provider=${provider}`, ...parts),
  })

  if (!result.ok) {
    return { ok: false, failure: classifyFailure(result.attempts) }
  }

  const plan = result.data as ModificationPlan
  if (typeof plan.unsupported === 'string' && plan.unsupported.trim()) {
    log(`provider=${result.provider}`, 'unsupported request')
    return { ok: false, failure: { reason: 'unsupported', detail: plan.unsupported.trim() } }
  }

  // `validate` above already confirmed this applies cleanly — `applyModification`
  // is pure and deterministic given the same (itinerary, plan), so re-running
  // it here is just re-deriving the result rather than trusting stale state.
  const applied = applyModification(itinerary, plan)
  if (!applied.ok) {
    return {
      ok: false,
      failure: { reason: 'validation_failed', detail: `Could not safely apply the requested change: ${applied.issue}` },
    }
  }

  log(`provider=${result.provider}`, 'applied · days touched', applied.touchedDays.join(', '))
  const summary = buildConfirmationSummary(itinerary, applied.itinerary, plan, applied.touchedDays)
  return { ok: true, itinerary: applied.itinerary, summary }
}

/** Same folding strategy as `generateAIItinerary.ts` — see its doc comment. */
function classifyFailure(attempts: PlanAttempt[]): { reason: ModificationFailureReason; detail: string } {
  const real = attempts.filter((a) => a.reason !== 'unavailable')
  if (real.length === 0) {
    return { reason: 'no_api_key', detail: 'No AI provider is configured or available.' }
  }

  const last = real[real.length - 1]
  const providers = [...new Set(attempts.map((a) => a.provider as ProviderName))].join(', ') || 'no provider'
  switch (last.reason) {
    case 'timeout':
      return { reason: 'timeout', detail: 'The AI planner took too long to respond.' }
    case 'invalid_response':
      return { reason: 'invalid_response', detail: 'The AI planner never returned a parseable plan.' }
    case 'repair_exhausted':
    case 'validation_failed':
      return {
        reason: 'validation_failed',
        detail: `The requested change failed validation after ${MAX_REPAIRS} repair attempt(s) across ${providers}.`,
      }
    default:
      return { reason: 'request_failed', detail: `The AI planner could not be reached (tried ${providers}).` }
  }
}

function log(...parts: unknown[]) {
  console.log('[Voyage AI · modify]', ...parts)
}

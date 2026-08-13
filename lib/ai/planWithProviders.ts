import type { AIProvider, ProviderFailureReason, ProviderName } from './providers/types'

/**
 * The one control-flow shared by trip generation and trip modification:
 * try each provider in order; within a provider, validate what comes back
 * and repair up to `maxRepairs` times *with that same provider* before
 * giving up on it and moving to the next. A provider is never retried after
 * a request-level failure (network, auth, rate limit) — only an
 * invalid-but-repairable plan gets a second attempt, and only from the
 * provider that produced it.
 *
 * Takes an already-resolved `providers: AIProvider[]` rather than reading
 * `AI_PROVIDER_ORDER`/instantiating providers itself, so it can be unit
 * tested against fake providers with no environment variables, no network,
 * and no real credentials involved — see `scripts/provider-router-check.ts`.
 */

export type PlanAttempt = { provider: ProviderName; reason: ProviderFailureReason }

export type PlanWithProvidersResult =
  | { ok: true; provider: ProviderName; data: unknown }
  | { ok: false; attempts: PlanAttempt[] }

export type ValidationOutcome =
  | { ok: true }
  | { ok: false; issues: { code: string; message: string }[] }

export async function planWithProviders(options: {
  providers: AIProvider[]
  system: string
  initialUserPrompt: string
  jsonSchema: unknown
  maxRepairs: number
  validate: (raw: unknown) => ValidationOutcome
  buildRepairPrompt: (previousUserPrompt: string, issues: string[]) => string
  log: (provider: ProviderName, ...parts: unknown[]) => void
}): Promise<PlanWithProvidersResult> {
  const { providers, system, initialUserPrompt, jsonSchema, maxRepairs, validate, buildRepairPrompt, log } = options
  const attempts: PlanAttempt[] = []

  for (const provider of providers) {
    if (!(await provider.isAvailable())) {
      log(provider.name, 'failed reason=unavailable')
      attempts.push({ provider: provider.name, reason: 'unavailable' })
      continue
    }

    log(provider.name, 'started')

    // Phase 4.3 — one shared AbortController for this provider's ENTIRE
    // attempt sequence (initial + every repair), not a fresh one per call.
    // A provider that never converges but keeps responding quickly enough
    // to dodge any single per-call timeout could otherwise repair its way
    // through `maxRepairs` calls, each restarting the clock — exactly what
    // let one provider block a request for minutes. Only providers that opt
    // in via `timeoutMs` get this; everyone else is unchanged. The timer is
    // always cleared before this provider's block exits, however it exits.
    const controller = provider.timeoutMs !== undefined ? new AbortController() : undefined
    const timer =
      controller && provider.timeoutMs !== undefined
        ? setTimeout(() => controller.abort(), provider.timeoutMs)
        : undefined

    try {
      let userPrompt = initialUserPrompt
      for (let attempt = 0; attempt <= maxRepairs; attempt++) {
        const attemptStart = Date.now()
        const result = await provider.complete({ system, userPrompt, jsonSchema, signal: controller?.signal })
        const elapsedMs = Date.now() - attemptStart

        if (!result.ok) {
          log(provider.name, `failed reason=${result.reason}`, `elapsedMs=${elapsedMs}`)
          attempts.push({ provider: provider.name, reason: result.reason })
          break
        }

        const validation = validate(result.data)
        if (validation.ok) {
          log(provider.name, 'success', `elapsedMs=${elapsedMs}`)
          return { ok: true, provider: provider.name, data: result.data }
        }

        const messages = validation.issues.map((issue) => issue.message)
        log(provider.name, 'validation failed', ...validation.issues.map((issue) => issue.code))
        userPrompt = buildRepairPrompt(userPrompt, messages)

        if (attempt === maxRepairs) {
          log(provider.name, 'failed reason=repair_exhausted')
          attempts.push({ provider: provider.name, reason: 'repair_exhausted' })
          break
        }
      }
    } finally {
      if (timer) clearTimeout(timer)
    }
  }

  return { ok: false, attempts }
}

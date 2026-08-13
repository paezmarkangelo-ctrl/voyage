/**
 * Phase 4.1 — the provider abstraction. Everything downstream of this file
 * (validation, scheduling, mutation, budget fitting) has no idea which
 * provider answered, and never will: an `AIProvider` takes a system prompt,
 * a user prompt, and a JSON Schema, and returns either parsed JSON or a
 * normalized failure reason. Nothing provider-specific — no Gemini response
 * type, no OpenAI response type — ever crosses this boundary.
 *
 * Supported providers: `openai-oauth`, `openrouter`, and `gemini`. A DeepSeek
 * adapter was built and live-tested in Phase 4.1 but removed — the account
 * behind the available key had no usable balance (DeepSeek's API is
 * pay-as-you-go, no free tier), so it added a dependency Voyage couldn't
 * actually run on. Phase 4.2 added `openrouter` (see `providers/openrouter.ts`)
 * for exactly the gap DeepSeek would have filled: a free-tier AI option for
 * when Gemini's own free-tier quota is exhausted. The abstraction below is
 * exactly the seam any future provider would implement without touching
 * anything downstream.
 */

export type ProviderName = 'openai-oauth' | 'openrouter' | 'gemini'

/**
 * Per-attempt failure classification, used for logging and for deciding
 * whether to move to the next provider. Coarser, user-facing outcomes
 * (`AIFailureReason` in `./types.ts` at the `lib/ai/` level,
 * `ModificationFailureReason` in `modifyTypes.ts`) are derived from this by
 * `planWithProviders.ts` once every configured provider has been tried —
 * this type never reaches the UI.
 */
export type ProviderFailureReason =
  | 'unavailable'
  | 'missing_credentials'
  | 'authentication_error'
  | 'rate_limited'
  | 'timeout'
  | 'network_error'
  | 'provider_error'
  | 'invalid_response'
  | 'validation_failed'
  | 'repair_exhausted'

export type ProviderRequest = {
  system: string
  userPrompt: string
  /** The exact JSON Schema the response must satisfy — see itinerarySchema.ts / modificationSchema.ts. */
  jsonSchema: unknown
  /**
   * Phase 4.3 — fires when this provider's overall time budget (see
   * `AIProvider.timeoutMs`) has been exceeded, covering the initial attempt
   * and every repair combined. Set by `planWithProviders.ts`, not by
   * whoever builds the outer request. A provider that honours it should
   * abort its own in-flight network call and resolve with
   * `{ ok: false, reason: 'timeout', ... }` — never leave the call running.
   * A provider may ignore this if it has no way to cancel its own SDK call;
   * `timeoutMs` is opt-in per provider for exactly that reason.
   */
  signal?: AbortSignal
}

export type ProviderResult =
  | { ok: true; data: unknown }
  | { ok: false; reason: ProviderFailureReason; detail: string }

/**
 * One provider's contract. `isAvailable()` must be cheap and side-effect
 * free — a credential-presence check, never a network call — so the router
 * can skip unconfigured providers without cost. `complete()` is the only
 * place a provider is allowed to touch the network, and it always returns a
 * `ProviderResult` rather than throwing for the "this didn't work out" case;
 * a thrown error means something actually broke in the adapter itself.
 */
export interface AIProvider {
  readonly name: ProviderName
  /**
   * Phase 4.3 — optional total wall-clock budget (ms) for this provider's
   * entire attempt sequence for one plan (the initial `complete()` call and
   * every repair combined), enforced externally by `planWithProviders.ts`
   * via a single `AbortController` shared across all of them — not reset
   * per attempt, which is what let a slow/unreliable provider multiply its
   * own per-call timeout by up to `1 + maxRepairs` attempts and block the
   * whole request for minutes. Providers that don't set this (Gemini, the
   * local OpenAI OAuth adapter) are unchanged: they keep relying solely on
   * their own internal per-call timeout, exactly as before.
   */
  readonly timeoutMs?: number
  isAvailable(): Promise<boolean>
  complete(request: ProviderRequest): Promise<ProviderResult>
}

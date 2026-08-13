import OpenAI from 'openai'
import { classifyOpenAICompatibleError } from './errors'
import type { AIProvider, ProviderRequest, ProviderResult } from './types'

const BASE_URL = 'https://openrouter.ai/api/v1'

/**
 * Phase 4.3 — total wall-clock budget for one full attempt sequence
 * (initial + every repair), not per HTTP call. Chosen from real measured
 * behaviour: successful live OpenRouter generations took ~88s and ~67s, but
 * once its free router started returning invalid ids, the repair loop plus
 * the official `openai` SDK's own default retrying (up to 2 retries per
 * call, each with its own fresh timeout) combined to block real requests
 * for 2.4-4+ minutes before Gemini ever got a turn. 60s is comfortably
 * below that multi-minute worst case while still leaving room for at least
 * one real round trip and a repair — enough to let a legitimately-slow-but-
 * working response land, not enough to make the app wait minutes for a
 * provider that isn't converging. Configurable, since "sensible" depends on
 * whatever the free router happens to be routing to right now.
 */
const DEFAULT_TIMEOUT_MS = 60_000

/**
 * OpenRouter's own free-model router — verified live against
 * openrouter.ai/docs (August 2026): `openrouter/free` randomly selects a
 * free (`:free`-suffixed) model per request, filtered to whichever of them
 * support the request's needs (here: JSON/structured output), so this
 * provider doesn't break when one specific free model rotates out of
 * availability. `openrouter/auto` was deliberately not used — it can route
 * to paid models and bill the account, which defeats the point of a free
 * fallback. Configurable via `OPENROUTER_MODEL` for anyone who wants a
 * specific `:free` model instead of the router.
 */
const DEFAULT_MODEL = 'openrouter/free'

/**
 * Phase 4.2 — a second AI-Chat-Completions-compatible provider, slotted
 * between OpenAI OAuth and Gemini so Voyage keeps generating with AI while
 * Gemini's free-tier daily quota is exhausted (see `providerRouter.ts`).
 * Uses the official `openai` SDK pointed at OpenRouter's base URL, exactly
 * as OpenRouter's own docs document: Bearer token, OpenAI-compatible
 * `/chat/completions`. No new dependency — `openai` is already installed
 * for `openaiOAuth.ts`.
 *
 * Structured output: OpenRouter's chat completions API accepts a
 * `response_format: { type: 'json_schema', ... }` request, and the free
 * router specifically uses it to filter to structured-output-capable
 * models. But per OpenRouter's own docs, "exact compliance is not
 * guaranteed on every endpoint" — enforcement varies by whichever
 * underlying free model gets picked. Voyage requests it anyway (it only
 * helps), but never treats it as a guarantee: the schema is also spelled
 * out in the prompt as a backup, and `validateAIPlan.ts`/
 * `validateModificationPlan.ts` remain the sole authority on whether a
 * response is acceptable — identical to every other provider. A response
 * that fails validation goes back through the same repair-then-failover
 * loop as any other provider; nothing here is trusted directly.
 *
 * Free-tier limitations worth knowing (openrouter.ai/docs, verified live):
 * 50 requests/day per account until $10 in credits has ever been purchased
 * (1000/day after), 20 requests/minute on `:free` models, and — unless the
 * account's privacy settings opt out — prompts sent to free models may be
 * used by the underlying provider for training. Voyage already sends only
 * destination-scoped catalogue candidates and trip preferences to any AI
 * provider (see `candidatePool.ts`), never personal data, but this is an
 * account-level OpenRouter setting Voyage's code cannot see or control —
 * whoever holds `OPENROUTER_API_KEY` should check
 * openrouter.ai/settings/privacy if that matters to them.
 */
export class OpenRouterProvider implements AIProvider {
  readonly name = 'openrouter' as const

  /** Read once from `OPENROUTER_TIMEOUT_MS` if set — see the constant above for how the default was chosen. */
  readonly timeoutMs: number = (() => {
    const raw = Number(process.env.OPENROUTER_TIMEOUT_MS)
    return Number.isFinite(raw) && raw > 0 ? raw : DEFAULT_TIMEOUT_MS
  })()

  async isAvailable(): Promise<boolean> {
    return Boolean(process.env.OPENROUTER_API_KEY)
  }

  async complete({ system, userPrompt, jsonSchema, signal }: ProviderRequest): Promise<ProviderResult> {
    const apiKey = process.env.OPENROUTER_API_KEY
    if (!apiKey) {
      return { ok: false, reason: 'missing_credentials', detail: 'OPENROUTER_API_KEY is not set.' }
    }

    // The SDK's own per-call `timeout` is set well ABOVE `this.timeoutMs`,
    // not equal to it. A live Phase 4.3 test showed that setting both to the
    // same value races the SDK's own internal timeout against the external
    // `signal` from `planWithProviders.ts` — whichever fires first determines
    // the error shape, and the SDK's own timeout doesn't reliably surface as
    // `APIUserAbortError` (see `errors.ts`), so it could land as a generic
    // `provider_error` instead of the correct `timeout`. Giving the SDK a
    // generous safety-net ceiling instead means `signal` — the real,
    // intentional budget — always wins the race and is always classified
    // correctly; the SDK's own timeout only matters if `signal` somehow
    // never fires at all.
    const client = new OpenAI({ baseURL: BASE_URL, apiKey, timeout: this.timeoutMs + 30_000 })
    const model = process.env.OPENROUTER_MODEL || DEFAULT_MODEL

    try {
      const response = await client.chat.completions.create(
        {
          model,
          messages: [
            { role: 'system', content: system },
            {
              role: 'user',
              content: `${userPrompt}\n\nRespond with a single JSON object only — no prose, no markdown fences — matching exactly this JSON Schema:\n${JSON.stringify(jsonSchema)}`,
            },
          ],
          response_format: {
            type: 'json_schema',
            json_schema: { name: 'voyage_plan', strict: true, schema: jsonSchema as Record<string, unknown> },
          },
        },
        // `maxRetries: 0` disables the SDK's own automatic retrying (default
        // 2 — see its own doc comment) so this call is exactly one real HTTP
        // attempt, not up to three. Blind SDK-level retries on top of
        // Voyage's own repair loop is exactly what let one provider consume
        // minutes; `planWithProviders.ts`'s repair loop is Voyage's own,
        // intentional retry, and stays. `signal` is the caller's shared
        // per-provider time budget (see `AIProvider.timeoutMs`) — passing it
        // through lets an exceeded budget actually cancel the in-flight
        // request instead of merely abandoning the `await`.
        { signal, maxRetries: 0 },
      )

      const text = response.choices[0]?.message?.content
      if (!text) return { ok: false, reason: 'invalid_response', detail: 'No content returned.' }
      try {
        return { ok: true, data: JSON.parse(stripCodeFence(text)) }
      } catch {
        return { ok: false, reason: 'invalid_response', detail: 'Response was not valid JSON.' }
      }
    } catch (error) {
      const classified = classifyOpenAICompatibleError(error)
      return { ok: false, ...classified }
    }
  }
}

/** Some chat models wrap JSON in ```json fences despite instructions not to. */
function stripCodeFence(text: string): string {
  const trimmed = text.trim()
  const match = /^```(?:json)?\s*([\s\S]*?)\s*```$/.exec(trimmed)
  return match ? match[1] : trimmed
}

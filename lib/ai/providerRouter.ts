import { GeminiProvider } from './providers/gemini'
import { OpenAIOAuthProvider } from './providers/openaiOAuth'
import { OpenRouterProvider } from './providers/openrouter'
import type { AIProvider, ProviderName } from './providers/types'

/**
 * Wires the real providers to their names and interprets `AI_PROVIDER_ORDER`.
 * This is the only file that knows the concrete provider classes exist —
 * `planWithProviders.ts` and the two orchestrators (`generateAIItinerary.ts`,
 * `modifyItinerary.ts`) only ever see `AIProvider`.
 *
 * Supported today: `openai-oauth`, `openrouter`, `gemini`. A DeepSeek adapter
 * was built and live-tested in Phase 4.1, then removed when the available
 * account turned out to have no usable balance — DeepSeek's API has no free
 * tier. Phase 4.2 added `openrouter` in its place: a free-tier AI option so
 * Voyage keeps generating with AI once Gemini's own free-tier quota is
 * exhausted. `FACTORIES` below is exactly where a replacement or additional
 * provider gets wired in later; nothing else in the router,
 * `planWithProviders.ts`, or either orchestrator would need to change.
 */

export const DEFAULT_PROVIDER_ORDER: ProviderName[] = ['openai-oauth', 'openrouter', 'gemini']

const FACTORIES: Record<ProviderName, () => AIProvider> = {
  'openai-oauth': () => new OpenAIOAuthProvider(),
  openrouter: () => new OpenRouterProvider(),
  gemini: () => new GeminiProvider(),
}

function isProviderName(value: string): value is ProviderName {
  return value in FACTORIES
}

/**
 * Reads `AI_PROVIDER_ORDER` (comma-separated, e.g. "openai-oauth,gemini").
 * Unknown tokens are warned about in development and skipped rather than
 * crashing the app; an empty or entirely-unknown value falls back to the
 * documented default order.
 */
export function resolveProviderOrder(): ProviderName[] {
  const raw = process.env.AI_PROVIDER_ORDER
  if (!raw) return DEFAULT_PROVIDER_ORDER

  const order: ProviderName[] = []
  for (const token of raw.split(',').map((s) => s.trim()).filter(Boolean)) {
    if (isProviderName(token)) {
      order.push(token)
    } else if (process.env.NODE_ENV !== 'production') {
      console.warn(`[Voyage AI] unknown provider "${token}" in AI_PROVIDER_ORDER — skipping`)
    }
  }
  return order.length > 0 ? order : DEFAULT_PROVIDER_ORDER
}

/** The real providers, in the configured order — what production code calls. */
export function resolveProviders(): AIProvider[] {
  return resolveProviderOrder().map((name) => FACTORIES[name]())
}

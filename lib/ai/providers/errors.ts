import { APIConnectionTimeoutError, APIError, APIUserAbortError } from 'openai'
import type { ProviderFailureReason } from './types'

/**
 * Error classification for providers built on the official `openai` SDK —
 * currently `openaiOAuth.ts` and `openrouter.ts`, kept as its own function
 * rather than inlined in either because any future OpenAI-Chat-Completions-
 * compatible provider would reuse it unchanged. Verified against the
 * installed SDK's real error hierarchy (`node_modules/openai/core/error.d.ts`)
 * rather than assumed: `APIError` has a numeric `.status`, and
 * connection/timeout failures come through as
 * `APIConnectionError`/`APIConnectionTimeoutError` with `status: undefined`.
 *
 * Phase 4.3: `APIUserAbortError` — thrown when a caller-supplied
 * `AbortSignal` fires (see `openrouter.ts`'s provider-level time budget) —
 * also extends `APIError` with `status: undefined`, so without this explicit
 * check first it would fall through to the generic "network_error" branch
 * below and be misreported: an intentional budget cutoff is a `timeout`, not
 * a connectivity failure.
 */
export function classifyOpenAICompatibleError(error: unknown): {
  reason: ProviderFailureReason
  detail: string
} {
  if (error instanceof APIUserAbortError) {
    return { reason: 'timeout', detail: 'The provider time budget was exceeded.' }
  }
  if (error instanceof APIConnectionTimeoutError) {
    return { reason: 'timeout', detail: 'The request timed out.' }
  }
  if (error instanceof APIError) {
    const status = error.status
    if (status === undefined) return { reason: 'network_error', detail: 'The provider could not be reached.' }
    if (status === 429) return { reason: 'rate_limited', detail: `status ${status}` }
    if (status === 401 || status === 403) return { reason: 'authentication_error', detail: `status ${status}` }
    return { reason: 'provider_error', detail: `status ${status}` }
  }
  return { reason: 'provider_error', detail: 'An unexpected error occurred.' }
}

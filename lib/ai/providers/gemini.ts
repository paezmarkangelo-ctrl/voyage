import { ApiError, callGemini, geminiModel, GoogleGenAI, isTimeout } from '../geminiClient'
import type { AIProvider, ProviderRequest, ProviderResult } from './types'

/**
 * Thin `AIProvider` wrapper around the existing `geminiClient.ts` — Phase 4.1
 * preserves that file exactly (structured output, disabled thinking budget,
 * model config, timeout) rather than rewriting working Gemini behavior.
 * This is the only new code for Gemini: mapping its already-sanitised error
 * handling onto the shared `ProviderResult` shape every provider returns.
 */
export class GeminiProvider implements AIProvider {
  readonly name = 'gemini' as const

  async isAvailable(): Promise<boolean> {
    return Boolean(process.env.GEMINI_API_KEY)
  }

  async complete({ system, userPrompt, jsonSchema }: ProviderRequest): Promise<ProviderResult> {
    const apiKey = process.env.GEMINI_API_KEY
    if (!apiKey) {
      return { ok: false, reason: 'missing_credentials', detail: 'GEMINI_API_KEY is not set.' }
    }

    const client = new GoogleGenAI({ apiKey })
    try {
      const data = await callGemini(client, geminiModel(), system, userPrompt, jsonSchema)
      if (data === null) {
        return { ok: false, reason: 'invalid_response', detail: 'No parseable JSON returned.' }
      }
      return { ok: true, data }
    } catch (error) {
      if (isTimeout(error)) {
        return { ok: false, reason: 'timeout', detail: 'The request timed out.' }
      }
      if (error instanceof ApiError) {
        const status = error.status
        if (status === 429) return { ok: false, reason: 'rate_limited', detail: `status ${status}` }
        if (status === 401 || status === 403) {
          return { ok: false, reason: 'authentication_error', detail: `status ${status}` }
        }
        return { ok: false, reason: 'provider_error', detail: `status ${status ?? 'unknown'}` }
      }
      return { ok: false, reason: 'provider_error', detail: 'An unexpected error occurred.' }
    }
  }
}

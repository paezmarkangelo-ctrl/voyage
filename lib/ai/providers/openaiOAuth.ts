import { resolveCodexAuthFilePath } from '@openai-oauth/local/auth-file'
import { openaiCredentials } from '@openai-oauth/local'
import { createOpenAIOptions } from '@openai-oauth/openai-client'
import { existsSync } from 'node:fs'
import OpenAI from 'openai'
import { classifyOpenAICompatibleError } from './errors'
import type { AIProvider, ProviderRequest, ProviderResult } from './types'

const REQUEST_TIMEOUT_MS = 25_000
/**
 * A documented, "mini"-tier model from the openai-oauth project's own
 * examples — used only if `OPENAI_OAUTH_MODEL` is unset *and* querying
 * `/v1/models` (§7 — account-specific, discovered dynamically) doesn't turn
 * up anything usable. Real availability depends entirely on the signed-in
 * ChatGPT account's plan, which is exactly why the query is attempted first.
 */
const FALLBACK_MODEL = 'gpt-5.4-mini'

let cachedModel: string | null = null

/**
 * "Sign in with your ChatGPT account" via github.com/EvanZhouDev/openai-oauth
 * (v2, unofficial/community-maintained — see README §4/§5/§6 for what this
 * implementation is grounded in).
 *
 * Local-only in this phase, by design: the project's hosted "Sign in with
 * ChatGPT" flow is browser-credential-bound and requires every visiting
 * traveller to install a browser extension — not something Voyage can
 * reasonably require of anonymous public users. See §6/§14 of the README's
 * Phase 4.1 section for the full reasoning; the seam here (`AIProvider`) is
 * exactly what a future hosted adapter would implement without touching the
 * router or the rest of the engine.
 *
 * SECURITY: `isAvailable()` only ever checks whether the local credentials
 * *file* exists (`fs.existsSync`) — it never opens, parses, or reads the
 * file, and never calls `loadAuthTokens()`. Actually authenticating a real
 * request is unavoidably delegated to `@openai-oauth/local`/`@openai-oauth
 * /openai-client`'s own token handling inside `complete()`, exactly as the
 * package is designed to be used — Voyage's own code never sees, logs, or
 * stores the token value at any point either way.
 */
export class OpenAIOAuthProvider implements AIProvider {
  readonly name = 'openai-oauth' as const

  async isAvailable(): Promise<boolean> {
    try {
      return existsSync(resolveCodexAuthFilePath())
    } catch {
      return false
    }
  }

  async complete({ system, userPrompt, jsonSchema }: ProviderRequest): Promise<ProviderResult> {
    if (!(await this.isAvailable())) {
      return { ok: false, reason: 'missing_credentials', detail: 'No local ChatGPT OAuth credentials found.' }
    }

    let client: OpenAI
    try {
      client = new OpenAI({ ...createOpenAIOptions(openaiCredentials()), timeout: REQUEST_TIMEOUT_MS })
    } catch {
      return { ok: false, reason: 'missing_credentials', detail: 'Local ChatGPT OAuth credentials could not be loaded.' }
    }

    const model = await resolveModel(client)

    try {
      const response = await client.chat.completions.create({
        model,
        messages: [
          { role: 'system', content: system },
          // The local OAuth proxy's structured-output support isn't
          // documented, so this doesn't request `response_format` at all —
          // unlike Gemini's native JSON-Schema mode. The schema is spelled
          // out in the prompt and the existing validate → repair loop is
          // what actually enforces correctness, the same as it always has.
          {
            role: 'user',
            content: `${userPrompt}\n\nRespond with a single JSON object only — no prose, no markdown fences — matching exactly this JSON Schema:\n${JSON.stringify(jsonSchema)}`,
          },
        ],
      })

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

async function resolveModel(client: OpenAI): Promise<string> {
  const configured = process.env.OPENAI_OAUTH_MODEL
  if (configured) return configured
  if (cachedModel) return cachedModel

  try {
    const page = await client.models.list()
    const ids = page.data.map((m) => m.id)
    cachedModel = ids.find((id) => id.includes('mini')) ?? ids[0] ?? FALLBACK_MODEL
  } catch {
    cachedModel = FALLBACK_MODEL
  }
  return cachedModel
}

/** Some chat models wrap JSON in ```json fences despite instructions not to. */
function stripCodeFence(text: string): string {
  const trimmed = text.trim()
  const match = /^```(?:json)?\s*([\s\S]*?)\s*```$/.exec(trimmed)
  return match ? match[1] : trimmed
}

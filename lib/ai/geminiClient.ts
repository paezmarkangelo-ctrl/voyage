import { ApiError, GoogleGenAI } from '@google/genai'

/**
 * The one place Voyage talks to Gemini over the wire. Split out of
 * `generateAIItinerary.ts` when Phase 4 added a second caller
 * (`modifyItinerary.ts`) that needs the exact same request shape against a
 * different schema — same timeout, same disabled-thinking budget, same
 * sanitised error handling, so a rate limit or a timeout behaves identically
 * whether the trip is being planned or edited.
 */

export const REQUEST_TIMEOUT_MS = 25_000
export const MAX_OUTPUT_TOKENS = 8192
export const DEFAULT_MODEL = 'gemini-3.5-flash'

export function geminiModel(): string {
  return process.env.GEMINI_MODEL || DEFAULT_MODEL
}

/** Returns the parsed JSON response, or `null` if it wasn't parseable JSON. */
export async function callGemini(
  client: GoogleGenAI,
  model: string,
  system: string,
  userPrompt: string,
  jsonSchema: unknown,
): Promise<unknown> {
  const response = await client.models.generateContent({
    model,
    contents: userPrompt,
    config: {
      systemInstruction: system,
      responseMimeType: 'application/json',
      responseJsonSchema: jsonSchema,
      maxOutputTokens: MAX_OUTPUT_TOKENS,
      // Selecting from a supplied list into a fixed JSON shape doesn't need
      // deep reasoning, and leaving the default on made the model spend
      // nearly its whole token budget "thinking" instead of answering —
      // observed truncating the response outright and taking ~26s, well
      // past our timeout. Disabled, the same prompts return complete,
      // equally well-personalized plans in 2-4s.
      thinkingConfig: { thinkingBudget: 0 },
      abortSignal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    },
  })

  const text = response.text
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

/** `AbortSignal.timeout()` surfaces as a DOMException — name varies slightly by runtime. */
export function isTimeout(error: unknown): boolean {
  return error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')
}

/** Never lets a provider error's raw text reach a response body or the client. */
export function safeMessage(error: unknown): string {
  if (error instanceof ApiError) return `Gemini API error (status ${error.status ?? 'unknown'}).`
  return 'The AI planner could not be reached.'
}

export { ApiError, GoogleGenAI }

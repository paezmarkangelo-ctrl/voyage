import type { Itinerary } from '@/lib/types'

export type ModifyFailureReason =
  | 'no_api_key'
  | 'request_failed'
  | 'timeout'
  | 'invalid_response'
  | 'validation_failed'
  | 'unsupported'
  | 'network'

export type ModifyTripResult =
  | { ok: true; itinerary: Itinerary; summary: string }
  | { ok: false; reason: ModifyFailureReason; message: string }

/**
 * On-brand copy for every way a modification can fail to apply — see
 * `docs/DATA-INTEGRITY.md` and the brief's "never expose raw Gemini output".
 * Server-sent detail (validation issue text, provider status codes) never
 * reaches this file; only a `reason` does, and the copy shown is always
 * Voyage's own, never model- or provider-authored prose.
 */
const FRIENDLY: Record<ModifyFailureReason, string> = {
  no_api_key: "Voyage couldn't process that change right now. Your current itinerary is unchanged.",
  request_failed: "Voyage couldn't process that change right now. Your current itinerary is unchanged.",
  timeout: "Voyage couldn't process that change right now. Your current itinerary is unchanged.",
  invalid_response: "Voyage couldn't process that change right now. Your current itinerary is unchanged.",
  network: "Voyage couldn't process that change right now. Your current itinerary is unchanged.",
  validation_failed:
    "I couldn't make that change without disrupting your trip. Your current itinerary is unchanged.",
  unsupported: 'What would you like to change — pace, activities, budget, food, or something else?',
}

/**
 * The client's only entry point into editing an existing trip. Unlike
 * `planTrip.ts`, there is deliberately no offline/local fallback here: a
 * conversational edit has no deterministic equivalent to fall back to, so a
 * failure of any kind just leaves the current itinerary exactly as it was —
 * see the brief's §24. `GEMINI_API_KEY` is never reached from here; the
 * request goes to the server, same as trip generation.
 */
export async function modifyTrip(itinerary: Itinerary, instruction: string): Promise<ModifyTripResult> {
  let res: Response
  try {
    res = await fetch('/api/modify-itinerary', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ itinerary, instruction }),
    })
  } catch {
    return { ok: false, reason: 'network', message: FRIENDLY.network }
  }

  const data = (await res.json().catch(() => null)) as
    | { itinerary?: Itinerary; summary?: string; reason?: ModifyFailureReason }
    | null

  if (res.ok && data?.itinerary) {
    return { ok: true, itinerary: data.itinerary, summary: data.summary ?? '' }
  }

  const reason = data?.reason && data.reason in FRIENDLY ? data.reason : 'request_failed'
  return { ok: false, reason, message: FRIENDLY[reason] }
}

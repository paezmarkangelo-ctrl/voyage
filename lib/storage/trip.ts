import type { Itinerary } from '@/lib/types'
import type { BuilderState } from '@/lib/builder/state'

/**
 * Client-side persistence for the current trip.
 *
 * Deliberately small and boring so Phase 3 can swap the four functions below
 * for API calls without touching a component. The generated trip lives in
 * `sessionStorage` (survives a refresh, gone when the tab closes) and
 * favourites live in `localStorage` because they are meant to outlast one
 * planning session.
 *
 * Everything is wrapped: storage throws in private-mode Safari and when a
 * quota is hit, and a failed save should never take the page down with it.
 */

const TRIP_KEY = 'voyage.trip.v1'
const BUILDER_KEY = 'voyage.builder.v1'
const FAVOURITES_KEY = 'voyage.favourites.v1'
const SOURCE_KEY = 'voyage.trip.source.v1'

/** Fired after any write so open views can re-read without prop drilling. */
export const TRIP_EVENT = 'voyage:trip-changed'
export const FAVOURITES_EVENT = 'voyage:favourites-changed'

function session(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.sessionStorage
  } catch {
    return null
  }
}

function local(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage
  } catch {
    return null
  }
}

function announce(name: string) {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent(name))
}

// -------------------------------------------------------------- itinerary

export function saveItinerary(itinerary: Itinerary): boolean {
  const store = session()
  if (!store) return false
  try {
    store.setItem(TRIP_KEY, JSON.stringify(itinerary))
    announce(TRIP_EVENT)
    return true
  } catch {
    return false
  }
}

export function loadItinerary(): Itinerary | null {
  const store = session()
  if (!store) return null
  try {
    const raw = store.getItem(TRIP_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Itinerary
    // A stored trip from an older shape is worse than no stored trip. `budget`
    // arrived with the budget constraint, so its absence dates the record.
    if (!parsed?.days?.length || !parsed.request?.destination) return null
    if (!parsed.budget?.status) return null
    return parsed
  } catch {
    return null
  }
}

export function clearItinerary() {
  try {
    session()?.removeItem(TRIP_KEY)
    announce(TRIP_EVENT)
  } catch {
    /* nothing to do */
  }
}

/**
 * Which planner actually produced the current trip — kept separately from the
 * itinerary itself so the engine stays AI-agnostic. `'fallback'` is the only
 * value the UI ever surfaces to the traveller, and only as a quiet note; see
 * `TripSidebar.tsx`.
 */
export type GenerationSource = 'ai' | 'fallback' | 'offline'

export function saveGenerationSource(source: GenerationSource) {
  try {
    session()?.setItem(SOURCE_KEY, source)
  } catch {
    /* nothing to do */
  }
}

/**
 * Writes the itinerary and the generation source that produced it together,
 * in one synchronous pass — the two were previously saved by separate calls
 * at different points in the caller's control flow, which meant a request
 * abandoned partway through (the user navigates away before the itinerary
 * write runs) could leave a generation-source note on record for a trip it
 * was never actually associated with. Callers that have both values in hand
 * at the same time should always use this instead of the two calls
 * separately; see `TripBuilder.tsx` and `useTripState.ts`.
 */
export function saveGenerationResult(itinerary: Itinerary, source: GenerationSource): boolean {
  const store = session()
  if (!store) return false
  try {
    store.setItem(TRIP_KEY, JSON.stringify(itinerary))
    store.setItem(SOURCE_KEY, source)
    announce(TRIP_EVENT)
    return true
  } catch {
    return false
  }
}

export function loadGenerationSource(): GenerationSource | null {
  try {
    const raw = session()?.getItem(SOURCE_KEY)
    return raw === 'ai' || raw === 'fallback' || raw === 'offline' ? raw : null
  } catch {
    return null
  }
}

// ---------------------------------------------------------- builder state

export function saveBuilderState(state: BuilderState) {
  try {
    session()?.setItem(BUILDER_KEY, JSON.stringify(state))
  } catch {
    /* nothing to do */
  }
}

export function loadBuilderState(): Partial<BuilderState> | null {
  try {
    const raw = session()?.getItem(BUILDER_KEY)
    return raw ? (JSON.parse(raw) as Partial<BuilderState>) : null
  } catch {
    return null
  }
}

// -------------------------------------------------------------- favourites

export function loadFavourites(): string[] {
  try {
    const raw = local()?.getItem(FAVOURITES_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string') : []
  } catch {
    return []
  }
}

/** Returns the new list so callers can set state without re-reading. */
export function toggleFavourite(templateId: string): string[] {
  const current = loadFavourites()
  const next = current.includes(templateId)
    ? current.filter((id) => id !== templateId)
    : [...current, templateId]
  try {
    local()?.setItem(FAVOURITES_KEY, JSON.stringify(next))
    announce(FAVOURITES_EVENT)
  } catch {
    /* the in-memory list still updates */
  }
  return next
}

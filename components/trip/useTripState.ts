'use client'

import { useCallback, useEffect, useState } from 'react'
import type { Itinerary } from '@/lib/types'
import { generateItinerary, ItineraryError, removeActivity, replaceActivity } from '@/lib/itinerary'
import { planTrip } from '@/lib/ai/planTrip'
import { modifyTrip } from '@/lib/ai/modifyTrip'
import { sampleTripRequest } from '@/lib/data/sampleTrip'
import type { GenerationSource } from '@/lib/storage/trip'
import {
  loadFavourites,
  loadItinerary,
  saveGenerationResult,
  saveItinerary,
  toggleFavourite as persistFavourite,
} from '@/lib/storage/trip'

export type TripStatus =
  | { status: 'loading' }
  | { status: 'ready'; itinerary: Itinerary; isSample: boolean }
  | { status: 'error'; message: string }

/**
 * Owns the itinerary shown at /trip.
 *
 * The generator is pure and knows nothing about React; this hook is the only
 * bridge. It reads the stored trip after mount — never during render, so the
 * server and client agree — and falls back to generating the sample request so
 * a cold visit to /trip still shows a real, generated itinerary rather than an
 * empty page.
 */
export type ModifyMessage = { tone: 'success' | 'error'; text: string }

export function useTripState() {
  const [state, setState] = useState<TripStatus>({ status: 'loading' })
  const [favourites, setFavourites] = useState<string[]>([])
  const [regenerating, setRegenerating] = useState(false)
  const [modifying, setModifying] = useState(false)
  const [modifyMessage, setModifyMessage] = useState<ModifyMessage | null>(null)
  const [previousItinerary, setPreviousItinerary] = useState<Itinerary | null>(null)

  useEffect(() => {
    setFavourites(loadFavourites())

    const stored = loadItinerary()
    if (stored) {
      setState({ status: 'ready', itinerary: stored, isSample: false })
      return
    }

    try {
      setState({
        status: 'ready',
        itinerary: generateItinerary(sampleTripRequest),
        isSample: true,
      })
    } catch (error) {
      setState({
        status: 'error',
        message:
          error instanceof ItineraryError
            ? error.message
            : 'We could not load an itinerary. Plan a trip and we will build one for you.',
      })
    }
  }, [])

  /**
   * Any edit makes the trip the traveller's own, so it is always persisted.
   * `source` is only ever passed by `regenerate` — a fresh generation result
   * has one to record; a manual edit (replace/remove/undo) doesn't change how
   * the underlying trip was originally built, so it leaves the existing
   * generation-source note alone. When a source *is* given, it is written in
   * the same pass as the itinerary via `saveGenerationResult` so the two can
   * never end up out of sync — see that function's doc comment.
   */
  const commit = useCallback((itinerary: Itinerary, source?: GenerationSource) => {
    setState({ status: 'ready', itinerary, isSample: false })
    if (source) {
      saveGenerationResult(itinerary, source)
    } else {
      saveItinerary(itinerary)
    }
  }, [])

  const replace = useCallback(
    (dayNumber: number, activityId: string, templateId: string) => {
      setState((current) => {
        if (current.status !== 'ready') return current
        const next = replaceActivity(current.itinerary, dayNumber, activityId, templateId)
        saveItinerary(next)
        return { status: 'ready', itinerary: next, isSample: false }
      })
    },
    [],
  )

  const remove = useCallback((dayNumber: number, activityId: string) => {
    setState((current) => {
      if (current.status !== 'ready') return current
      const next = removeActivity(current.itinerary, dayNumber, activityId)
      saveItinerary(next)
      return { status: 'ready', itinerary: next, isSample: false }
    })
  }, [])

  const regenerate = useCallback(() => {
    if (state.status !== 'ready' || regenerating) return
    setRegenerating(true)

    // Same request, next variant — the server reads the bumped variant as an
    // explicit instruction to produce a materially different plan.
    const request = state.itinerary.request
    const variant = state.itinerary.variant + 1

    planTrip(request, { variant })
      .then((result) => {
        commit(result.itinerary, result.source)
      })
      .catch((error) => {
        setState({
          status: 'error',
          message:
            error instanceof ItineraryError
              ? error.message
              : 'We could not rebuild this trip. Try again in a moment.',
        })
      })
      .finally(() => setRegenerating(false))
  }, [state, regenerating, commit])

  const toggleFavourite = useCallback((templateId: string) => {
    setFavourites(persistFavourite(templateId))
  }, [])

  /**
   * Phase 4's conversational edit. Unlike `regenerate`, there is no offline
   * fallback to reach for on failure — the current trip is simply left
   * exactly as it was, and `modifyMessage` carries the on-brand explanation
   * `modifyTrip.ts` already derived. `previousItinerary` keeps exactly one
   * prior state for "Undo", deliberately not a full history stack.
   */
  const applyModification = useCallback(
    (instruction: string) => {
      if (state.status !== 'ready' || modifying) return
      const before = state.itinerary
      setModifying(true)
      setModifyMessage(null)

      modifyTrip(before, instruction).then((result) => {
        if (result.ok) {
          setPreviousItinerary(before)
          setModifyMessage({ tone: 'success', text: result.summary })
          commit(result.itinerary)
        } else {
          setModifyMessage({ tone: 'error', text: result.message })
        }
        setModifying(false)
      })
    },
    [state, modifying, commit],
  )

  const undoModification = useCallback(() => {
    setPreviousItinerary((previous) => {
      if (previous) {
        commit(previous)
        setModifyMessage(null)
      }
      return null
    })
  }, [commit])

  const dismissModifyMessage = useCallback(() => setModifyMessage(null), [])

  return {
    state,
    favourites,
    regenerating,
    replace,
    remove,
    regenerate,
    toggleFavourite,
    modifying,
    modifyMessage,
    canUndoModification: previousItinerary !== null,
    applyModification,
    undoModification,
    dismissModifyMessage,
  }
}

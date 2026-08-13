import { daysBetween } from '@/lib/dates'
import { builderSteps, type BuilderStepId } from '@/lib/data/preferences'
import { isPlannable } from '@/lib/itinerary'
import { MAX_TRIP_DAYS } from '@/lib/itinerary/generateItinerary'
import type { BuilderState } from './state'

/**
 * Step-level validation.
 *
 * Each rule returns a sentence written to the traveller, in the interface's
 * voice: what is missing and what to do about it. No rule ever blocks going
 * *back* — you can always return to a step and change your mind.
 */
export type StepIssue = {
  step: BuilderStepId
  message: string
}

export function issueForStep(index: number, state: BuilderState): string | null {
  const step = builderSteps[index]
  if (!step) return null

  switch (step.id) {
    case 'destination': {
      if (!state.destinationId) return 'Choose a destination to carry on.'
      if (!isPlannable(state.destinationId)) {
        // The honest refusal `docs/DATA-INTEGRITY.md` §9 asks for. Voyage would
        // rather decline than improvise a trip for a place it has no data on.
        return 'We don’t have enough verified information to safely build this trip yet. Pick another destination, or try again later.'
      }
      return null
    }

    case 'dates': {
      const span = daysBetween(state.departure, state.ret)
      if (Number.isNaN(span)) return 'Pick a departure and a return date.'
      if (span < 1) return 'Your return needs to be at least a day after you leave.'
      if (span + 1 > MAX_TRIP_DAYS) {
        return `Voyage plans up to ${MAX_TRIP_DAYS} days at a time. Shorten the dates to carry on.`
      }
      return null
    }

    case 'travelers':
      if (state.adults < 1) return 'A trip needs at least one adult traveller.'
      return null

    case 'style':
      if (!state.style) return 'Pick a pace for your days.'
      return null

    case 'interests':
      if (state.interests.length === 0) {
        return 'Pick at least one thing you’re into so we know what to build around.'
      }
      return null

    case 'budget':
      if (!(state.budget > 0)) return 'Set a budget above zero.'
      if (!state.accommodation) return 'Choose where you’d rather sleep.'
      return null

    default:
      return null
  }
}

export function canAdvance(index: number, state: BuilderState) {
  return issueForStep(index, state) === null
}

/** Every step that still needs attention, in order. */
export function outstandingIssues(state: BuilderState): StepIssue[] {
  return builderSteps
    .map((step, index) => ({ step: step.id, message: issueForStep(index, state) }))
    .filter((issue): issue is StepIssue => issue.message !== null)
}

/** Index of the first incomplete step, or `null` when the brief is ready. */
export function firstIncompleteStep(state: BuilderState): number | null {
  for (let i = 0; i < builderSteps.length; i++) {
    if (issueForStep(i, state) !== null) return i
  }
  return null
}

export function stepIndexOf(id: BuilderStepId) {
  return builderSteps.findIndex((s) => s.id === id)
}

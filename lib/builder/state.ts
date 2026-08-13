import type {
  AccommodationId,
  TravelStyleId,
  TravelerTypeId,
  TripRequest,
} from '@/lib/types'
import { getDestination } from '@/lib/data/destinations'
import { interests as allInterests } from '@/lib/data/preferences'

/**
 * Everything the six builder steps collect, in one object.
 *
 * This is the only mutable state in the builder — steps read from it and patch
 * it, which is what makes Back → Next lossless. `toTripRequest` is the single
 * point where it becomes the engine's input.
 */
export type BuilderState = {
  destinationId: string | null
  /** Search box contents. Kept so returning to step 01 restores the view. */
  query: string
  departure: string
  ret: string
  flexible: boolean
  travelerType: TravelerTypeId
  adults: number
  children: number
  style: TravelStyleId
  interests: string[]
  budget: number
  accommodation: AccommodationId | ''
}

/**
 * Deliberately incomplete: destination, interests, and accommodation start
 * unset so the validation in `lib/builder/validation.ts` has something to
 * catch. Dates and pace start at sensible defaults because a calendar and a
 * slider always have a value.
 */
export const initialBuilderState: BuilderState = {
  destinationId: null,
  query: '',
  departure: '2026-09-14',
  ret: '2026-09-20',
  flexible: false,
  travelerType: 'couple',
  adults: 2,
  children: 0,
  style: 'balanced',
  interests: [],
  budget: 45000,
  accommodation: '',
}

export function travellerCount(state: BuilderState) {
  return state.adults + state.children
}

/**
 * Builds the engine's input. Returns `null` when the state is not complete
 * enough to plan from — callers should have run validation first.
 */
export function toTripRequest(state: BuilderState): TripRequest | null {
  const destination = getDestination(state.destinationId)
  if (!destination || !state.accommodation) return null

  return {
    destination,
    startDate: state.departure,
    endDate: state.ret,
    travelers: {
      type: state.travelerType,
      adults: state.adults,
      children: state.children,
    },
    travelStyle: state.style,
    interests: allInterests.filter((i) => state.interests.includes(i.id)),
    budget: state.budget,
    accommodation: state.accommodation,
    flexibleDates: state.flexible,
  }
}

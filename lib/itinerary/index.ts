/**
 * The itinerary engine.
 *
 * Pure TypeScript — nothing in here imports React or touches the DOM. The UI
 * hands it a `TripRequest` and gets an `Itinerary` back; Phase 3 can swap the
 * body of `generateItinerary` for a model call without any component
 * knowing about it.
 */
export {
  generateItinerary,
  finishItinerary,
  assertValid,
  isPlannable,
  ItineraryError,
  MAX_TRIP_DAYS,
  type GenerateOptions,
  type ItineraryErrorCode,
} from './generateItinerary'

export {
  findAlternatives,
  replaceActivity,
  removeActivity,
  addActivity,
  applyPaceOverride,
  countActivities,
} from './mutations'

export { estimateBudget, isMeal } from './budgetEstimator'
export { fitToBudget, budgetStatusFor } from './budgetFitter'
export { rankActivities, scoreTemplate, WEIGHTS } from './activityMatcher'
export { budgetTierFor, PACES, toClock, fromClock, absoluteStart } from './pacing'

import type { TripRequest } from '@/lib/types'
import { destinations } from './destinations'
import { interests } from './preferences'

/**
 * The request behind the example itinerary.
 *
 * `/trip` shows this when nothing has been planned yet — the "See example
 * trip" link on the landing page, or a cold visit to the route. It goes
 * through the same generator as a real trip; there is no static itinerary
 * anywhere in the project any more.
 */
export const sampleTripRequest: TripRequest = {
  destination: destinations[0], // Tokyo
  startDate: '2026-09-14',
  endDate: '2026-09-20',
  travelers: { type: 'couple', adults: 2, children: 0 },
  travelStyle: 'balanced',
  interests: interests.filter((i) => ['food', 'culture', 'photography'].includes(i.id)),
  budget: 45000,
  accommodation: 'midrange',
  flexibleDates: false,
}

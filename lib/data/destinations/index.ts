import type { Destination } from '@/lib/types'
import { japan } from './japan'
import { southKorea } from './south-korea'
import { hongKong } from './hong-kong'
import { vietnam } from './vietnam'
import { singapore } from './singapore'
import { macau } from './macau'
import { thailand } from './thailand'
import { indonesia } from './indonesia'
import { france } from './france'
import { italy } from './italy'
import { spain } from './spain'
import { usa } from './usa'
import { portugal } from './portugal'
import { taiwan } from './taiwan'
import { malaysia } from './malaysia'

/**
 * Featured + searchable destinations, grouped by country/territory in one
 * file per `countryId` (see `./japan.ts`, `./vietnam.ts`, etc.) so adding a
 * new destination is a data change, not an edit to this file. This module
 * only aggregates and re-exports.
 *
 * `tint` drives the placeholder plate; replace `image` with a photo URL and
 * everything downstream keeps working. `gateway` and `costIndex` are consumed
 * by the itinerary generator — the first for arrival/departure fixtures, the
 * second to scale accommodation, food, and transport estimates.
 *
 * Destinations with an entry in `lib/data/activities/` can be generated for;
 * `isPlannable()`/`plannableDestinationIds` (in `lib/data/activities`) is the
 * single source of truth for that — there is deliberately no separate
 * "supported" flag stored here that could drift out of sync.
 *
 * ## Data integrity
 *
 * See `docs/DATA-INTEGRITY.md`. The gateway block is a **planning assumption**,
 * not a booking: Voyage does not sell flights and has no live schedule, so the
 * arrival and departure times are the reasonable-hypothesis anchors the day-one
 * and final-day fixtures are laid out around. Transfer durations and costs are
 * Voyage's estimates.
 */

export const destinations: Destination[] = [
  ...japan,
  ...southKorea,
  ...hongKong,
  ...vietnam,
  ...singapore,
  ...macau,
  ...thailand,
  ...indonesia,
  ...france,
  ...italy,
  ...spain,
  ...usa,
  ...portugal,
  ...taiwan,
  ...malaysia,
]

/** The five shown in the landing page editorial grid. */
export const featuredDestinations = destinations.slice(0, 5)

/** Quick picks offered in builder step 01, by stable id — order is deliberate, not incidental to array position. */
const POPULAR_IDS = ['tokyo', 'paris', 'bali', 'seoul', 'barcelona', 'bangkok']
export const popularDestinations = POPULAR_IDS.map(
  (id) => destinations.find((d) => d.id === id)!,
)

export function getDestination(id: string | null | undefined) {
  if (!id) return null
  return destinations.find((d) => d.id === id) ?? null
}

export type CountryGroup = {
  countryId: string
  country: string
  region: string
  destinations: Destination[]
}

/** Destinations grouped by `countryId`, in first-appearance order — what the destination selector renders. */
export function countries(list: Destination[] = destinations): CountryGroup[] {
  const groups = new Map<string, CountryGroup>()
  for (const destination of list) {
    const existing = groups.get(destination.countryId)
    if (existing) {
      existing.destinations.push(destination)
    } else {
      groups.set(destination.countryId, {
        countryId: destination.countryId,
        country: destination.country,
        region: destination.region,
        destinations: [destination],
      })
    }
  }
  return [...groups.values()]
}

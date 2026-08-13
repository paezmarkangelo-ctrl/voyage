import type { ActivityTemplate } from '@/lib/types'
import { tokyo } from './tokyo'
import { osaka } from './osaka'
import { kyoto } from './kyoto'
import { bali } from './bali'
import { paris } from './paris'
import { seoul } from './seoul'
import { busan } from './busan'
import { jeju } from './jeju'
import { newYork } from './new-york'
import { barcelona } from './barcelona'
import { hongKong } from './hong-kong'
import { hanoi } from './hanoi'
import { hoChiMinhCity } from './ho-chi-minh-city'
import { daNang } from './da-nang'
import { singapore } from './singapore'
import { macau } from './macau'
import { bangkok } from './bangkok'
import { phuket } from './phuket'
import { chiangMai } from './chiang-mai'
import { taipei } from './taipei'
import { kualaLumpur } from './kuala-lumpur'

/**
 * The activity catalogue the generator plans from, aggregated from one file
 * per city in this directory. Adding a new destination's activities means
 * adding a new file here and one import line — the generator, validator,
 * and scheduler never change. See `./shared.ts` for the `make()` helper and
 * the data-integrity contract every record in every file below follows.
 */

export const activityTemplates: ActivityTemplate[] = [
  ...tokyo,
  ...osaka,
  ...kyoto,
  ...bali,
  ...paris,
  ...seoul,
  ...busan,
  ...jeju,
  ...newYork,
  ...barcelona,
  ...hongKong,
  ...hanoi,
  ...hoChiMinhCity,
  ...daNang,
  ...singapore,
  ...macau,
  ...bangkok,
  ...phuket,
  ...chiangMai,
  ...taipei,
  ...kualaLumpur,
]

const byDestination = new Map<string, ActivityTemplate[]>()
for (const template of activityTemplates) {
  const list = byDestination.get(template.destinationId) ?? []
  list.push(template)
  byDestination.set(template.destinationId, list)
}

export function activitiesFor(destinationId: string): ActivityTemplate[] {
  return byDestination.get(destinationId) ?? []
}

const byId = new Map(activityTemplates.map((t) => [t.id, t]))

export function getTemplate(id: string | undefined) {
  return id ? byId.get(id) : undefined
}

/** Destination ids the generator has a catalogue for. */
export const plannableDestinationIds = [...byDestination.keys()]

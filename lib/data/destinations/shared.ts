import type { Verification } from '@/lib/types'

/**
 * The gateway block (airport, transfer, arrival/departure time) is a
 * **planning assumption**, not a booking — Voyage does not sell flights and
 * has no live schedule. See `docs/DATA-INTEGRITY.md`. Every destination
 * record ships with this until a specific field is genuinely sourced.
 */
export const UNSOURCED: Verification = Object.freeze({
  status: 'unknown',
  fields: Object.freeze({
    cost: 'estimated',
    travelMinutes: 'estimated',
    description: 'unknown',
    location: 'unknown',
    hours: 'unknown',
  }),
}) as Verification

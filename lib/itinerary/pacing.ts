import type { CostTier, TimeOfDay, TravelStyleId } from '@/lib/types'
import { BUDGET_TIER_BREAKS } from '@/lib/data/preferences'

/** Minutes from midnight. */
export const MIN = (h: number, m = 0) => h * 60 + m

export type MealWindow = {
  slot: 'breakfast' | 'lunch' | 'dinner'
  start: number
  end: number
}

/**
 * Windows are generous on purpose. A tight breakfast window plus a late start
 * leaves no room for anything between breakfast and lunch, which is how you
 * end up generating a day that is three meals and nothing else.
 */
export const MEAL_WINDOWS: MealWindow[] = [
  { slot: 'breakfast', start: MIN(7, 30), end: MIN(10) },
  { slot: 'lunch', start: MIN(12), end: MIN(14, 30) },
  { slot: 'dinner', start: MIN(18, 30), end: MIN(20, 45) },
]

export type Pace = {
  id: TravelStyleId
  /** Target non-meal activities on a normal day. */
  perDay: number
  /** On the arrival day, after the flight and check-in. */
  perArrivalDay: number
  /** On the departure day, before check-out. */
  perDepartureDay: number
  /** Slack added on top of each activity's own travel time. */
  buffer: number
  dayStart: number
  dayEnd: number
  /** Packed travellers grab something on the way; the others sit down. */
  includeBreakfast: boolean
  /** Extra minutes added to a sit-down meal. */
  mealPadding: number
  /**
   * How strongly to prefer staying in the same neighbourhood. A packed day
   * only works if it is routed tightly; a relaxed day can wander.
   */
  areaBonus: number
}

export const PACES: Record<TravelStyleId, Pace> = {
  relaxed: {
    id: 'relaxed',
    perDay: 2,
    perArrivalDay: 1,
    perDepartureDay: 1,
    buffer: 40,
    dayStart: MIN(8, 45),
    dayEnd: MIN(21),
    includeBreakfast: true,
    mealPadding: 25,
    areaBonus: 2,
  },
  balanced: {
    id: 'balanced',
    perDay: 4,
    perArrivalDay: 2,
    perDepartureDay: 1,
    buffer: 25,
    dayStart: MIN(8, 30),
    dayEnd: MIN(21, 45),
    includeBreakfast: true,
    mealPadding: 10,
    areaBonus: 5,
  },
  packed: {
    id: 'packed',
    perDay: 6,
    perArrivalDay: 2,
    perDepartureDay: 2,
    buffer: 15,
    dayStart: MIN(8),
    dayEnd: MIN(22, 30),
    includeBreakfast: false,
    mealPadding: 0,
    areaBonus: 9,
  },
}

/** Which period of the day a clock time falls in. */
export function periodOf(minutes: number): TimeOfDay {
  if (minutes < MIN(12)) return 'morning'
  if (minutes < MIN(17)) return 'afternoon'
  return 'evening'
}

/** Minutes from midnight → "14:30". */
export function toClock(minutes: number): string {
  const wrapped = ((minutes % 1440) + 1440) % 1440
  const h = Math.floor(wrapped / 60)
  const m = Math.round(wrapped % 60)
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

/** "14:30" → minutes from midnight. */
export function fromClock(clock: string): number {
  const [h, m] = clock.split(':').map(Number)
  return h * 60 + m
}

/**
 * An activity's true absolute start, in minutes from day 1's midnight —
 * `fromClock` unwrapped back out by `dayOffset` (see `lib/types.ts#Activity`).
 * Chronological comparisons between two activities on the same
 * `ItineraryDay` must go through this rather than comparing `time` strings
 * or bare `fromClock` output directly: two activities either side of
 * midnight can otherwise compare as if the later one came first.
 */
export function absoluteStart(activity: { time: string; dayOffset?: number }): number {
  return fromClock(activity.time) + (activity.dayOffset ?? 0) * 1440
}

/** Which cost tier a per-person budget buys. */
export function budgetTierFor(budget: number): CostTier {
  if (budget < BUDGET_TIER_BREAKS.comfort) return 'budget'
  if (budget < BUDGET_TIER_BREAKS.premium) return 'comfort'
  return 'premium'
}

const TIER_RANK: Record<CostTier, number> = { budget: 0, comfort: 1, premium: 2 }

export function tierRank(tier: CostTier) {
  return TIER_RANK[tier]
}

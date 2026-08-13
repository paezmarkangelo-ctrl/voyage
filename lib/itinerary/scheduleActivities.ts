import type {
  Activity,
  ActivityCategory,
  ActivityTemplate,
  Destination,
  ItineraryDay,
  TripRequest,
  Verification,
} from '@/lib/types'
import { suitsPeriod, type ScoredTemplate } from './activityMatcher'
import {
  MEAL_WINDOWS,
  PACES,
  fromClock,
  periodOf,
  toClock,
  type MealWindow,
  type Pace,
} from './pacing'

/**
 * Lays a day out on a clock.
 *
 * The scheduler works forward from the day's start, dropping in meals when the
 * clock reaches their window and filling the gaps with the best-scoring
 * activity that actually fits: right period of day, short enough for the time
 * left, and preferably in the neighbourhood you are already standing in.
 *
 * Arrival and departure days are built around fixtures — the flight, the
 * transfer, check-in and check-out — which never move.
 */

export type DayKind = 'arrival' | 'normal' | 'departure'

/**
 * Fixtures are Voyage's own scaffolding rather than catalogue records, and
 * every number in them — the assumed landing time, the transfer duration, the
 * transfer fare — is something we worked out. See `docs/DATA-INTEGRITY.md`.
 */
const FIXTURE_VERIFICATION: Verification = Object.freeze({
  status: 'estimated',
  fields: Object.freeze({
    cost: 'estimated',
    travelMinutes: 'estimated',
    description: 'estimated',
    location: 'unknown',
    hours: 'unknown',
  }),
}) as Verification

export type ScheduleContext = {
  request: TripRequest
  pace: Pace
  ranked: ScoredTemplate[]
  /** Template ids already used as a headline activity somewhere in the trip. */
  usedMajors: Set<string>
  /** Meals may repeat across a week; this keeps them rotating. */
  mealUse: Map<string, number>
  variant: number
}

export function createContext(
  request: TripRequest,
  ranked: ScoredTemplate[],
  variant: number,
): ScheduleContext {
  return {
    request,
    pace: PACES[request.travelStyle],
    ranked,
    usedMajors: new Set(),
    mealUse: new Map(),
    variant,
  }
}

export function scheduleDay(
  dayNumber: number,
  kind: DayKind,
  ctx: ScheduleContext,
  /**
   * Overrides the pace-derived activity count for this one day. The AI
   * planner uses this: it hands `ctx.ranked` a small, already-chosen set of
   * templates for the day and wants all of them attempted, not whatever
   * `pacing.ts` would target for a freshly-ranked whole catalogue.
   */
  targetOverride?: number,
): Activity[] {
  const { pace, request } = ctx
  const gw = request.destination.gateway
  const items: Activity[] = []
  let seq = 0
  let clock = pace.dayStart
  let lastArea: string | null = null
  let lastCategory: ActivityCategory | null = null

  // How much of each category the day already holds — keeps a single day from
  // turning into four consecutive museums.
  const todayCounts = new Map<ActivityCategory, number>()

  const place = (
    template: ActivityTemplate,
    isMeal: boolean,
    notBefore?: number,
  ) => {
    const travel = items.length === 0 ? 0 : template.travelMinutes + pace.buffer
    let start = clock + travel
    if (notBefore !== undefined) start = Math.max(start, notBefore)
    const duration = template.durationMinutes + (isMeal ? pace.mealPadding : 0)
    items.push(toActivity(template, start, duration, travel, dayNumber, seq++))
    clock = start + duration
    lastArea = template.area
    lastCategory = template.category
    todayCounts.set(template.category, (todayCounts.get(template.category) ?? 0) + 1)
    if (isMeal) {
      ctx.mealUse.set(template.id, (ctx.mealUse.get(template.id) ?? 0) + 1)
    } else {
      ctx.usedMajors.add(template.id)
    }
  }

  // ---- arrival fixtures: the flight lands when the flight lands
  if (kind === 'arrival') {
    const landed = fromClock(gw.arrivalTime)
    items.push(
      fixture({
        key: 'arrival',
        dayNumber,
        seq: seq++,
        title: `Arrive at ${gw.airport}`,
        glyph: '✈️',
        category: 'Travel',
        area: gw.arrivalArea,
        location: gw.airport,
        start: landed,
        duration: 60,
        cost: 0,
        price: 'Included',
        description:
          'Voyage does not book flights — this is an assumed landing time for your first day to hang off, so shift it if your own flight differs. Immigration and baggage usually run about an hour. Pick up a transit card and a local SIM before you leave the terminal.',
      }),
    )
    clock = landed + 60

    items.push(
      fixture({
        key: 'transfer-in',
        dayNumber,
        seq: seq++,
        title: gw.transferLabel,
        glyph: '🚆',
        category: 'Travel',
        area: gw.arrivalArea,
        location: `${gw.airport} → ${gw.arrivalArea}`,
        start: clock,
        duration: gw.transferMinutes,
        cost: gw.transferCost,
        price: 'Included',
        description:
          'Estimated transfer time and fare — check the operator for the current timetable. A window seat on the way in is worth keeping your camera out for.',
      }),
    )
    clock += gw.transferMinutes

    items.push(
      fixture({
        key: 'check-in',
        dayNumber,
        seq: seq++,
        title: 'Hotel check-in',
        glyph: '🏨',
        category: 'Stay',
        area: gw.arrivalArea,
        location: gw.arrivalArea,
        start: clock,
        duration: 45,
        cost: 0,
        price: 'In accommodation',
        description:
          'Drop bags, shower, and resist the nap. Staying up until a local bedtime is the fastest way through the jet lag.',
      }),
    )
    clock += 45
    lastArea = gw.arrivalArea
  }

  // ---- departure fixtures, worked backwards from the flight
  const tail: Activity[] = []
  let hardStop = pace.dayEnd

  if (kind === 'departure') {
    const departs = fromClock(gw.departureTime)
    const boarding = departs - 120
    const transferOut = boarding - gw.transferMinutes
    const checkout = transferOut - 40

    tail.push(
      fixture({
        key: 'check-out',
        dayNumber,
        seq: 90,
        title: 'Hotel check-out',
        glyph: '🧳',
        category: 'Stay',
        area: gw.arrivalArea,
        location: gw.arrivalArea,
        start: checkout,
        duration: 30,
        cost: 0,
        price: 'In accommodation',
        description: 'Most properties will hold bags after check-out if you want one more hour outside.',
      }),
      fixture({
        key: 'transfer-out',
        dayNumber,
        seq: 91,
        title: `Transfer to ${gw.airport}`,
        glyph: '🚆',
        category: 'Travel',
        area: gw.arrivalArea,
        location: `${gw.arrivalArea} → ${gw.airport}`,
        start: transferOut,
        duration: gw.transferMinutes,
        cost: gw.transferCost,
        price: 'Included',
        description: 'Estimated transfer time and fare — allow all of it. Airport queues are the one part of a trip that never runs early.',
      }),
      fixture({
        key: 'depart',
        dayNumber,
        seq: 92,
        title: `Depart from ${gw.airport}`,
        glyph: '✈️',
        category: 'Travel',
        area: gw.arrivalArea,
        location: gw.airport,
        start: boarding,
        duration: 120,
        cost: 0,
        price: 'Included',
        description: 'An assumed departure time, not a booked flight. Check-in, security, and the last of your loose change spent badly in duty free.',
      }),
    )
    hardStop = checkout - 20
  }

  // ---- meals still ahead of us today
  const pending: MealWindow[] = MEAL_WINDOWS.filter((w) => {
    if (w.slot === 'breakfast' && (!pace.includeBreakfast || kind === 'arrival')) return false
    return w.end > clock && w.start < hardStop
  })

  const target =
    targetOverride ??
    (kind === 'arrival' ? pace.perArrivalDay : kind === 'departure' ? pace.perDepartureDay : pace.perDay)

  const pickMajor = (available: number): ActivityTemplate | null => {
    const period = periodOf(clock + 20)
    let best: ActivityTemplate | null = null
    let bestScore = -Infinity

    for (const scored of ctx.ranked) {
      const t = scored.template
      if (t.mealSlot) continue
      if (ctx.usedMajors.has(t.id)) continue
      // `available` already has one `pace.buffer` subtracted (see the call
      // site), but the actual cost of placing this activity — computed the
      // same way `wouldEnd`/`place` compute it — is its own travelMinutes
      // *plus* that buffer, not the buffer alone. An activity with an
      // above-default travelMinutes (a day trip, a long transfer) could pass
      // this filter on duration alone and then land past the day's real
      // ceiling once travel was actually added, most visibly overrunning a
      // departure day's check-out fixture.
      if (t.durationMinutes + t.travelMinutes > available) continue
      if (!suitsPeriod(t, period)) continue

      let s = scored.score
      if (t.bestTime.length > 0) s += 6
      if (lastArea && t.area === lastArea) s += pace.areaBonus
      if (lastCategory && t.category === lastCategory) s -= 4
      // Spread categories across a day — but lightly when the category is
      // something the traveller actually asked for. Three beaches in a row is
      // the correct answer for someone who chose beaches.
      s -= (scored.matches > 0 ? 2 : 6) * (todayCounts.get(t.category) ?? 0)

      if (s > bestScore) {
        bestScore = s
        best = t
      }
    }
    return best
  }

  /**
   * Where `place()` would leave the clock. Used to keep the last day's meals
   * from running over the check-out fixture — the tail is computed backwards
   * from the flight, so anything that overruns it lands *after* it in the
   * list and the day reads out of order.
   */
  const wouldEnd = (template: ActivityTemplate, isMeal: boolean, notBefore?: number) => {
    const travel = items.length === 0 ? 0 : template.travelMinutes + pace.buffer
    let start = clock + travel
    if (notBefore !== undefined) start = Math.max(start, notBefore)
    return start + template.durationMinutes + (isMeal ? pace.mealPadding : 0)
  }

  // Only the departure day has a stop earlier than the day's own end, and only
  // there does overrunning it corrupt the ordering.
  const mealDeadline = kind === 'departure' ? hardStop : Infinity

  const pickMeal = (slot: MealWindow['slot']): ActivityTemplate | null => {
    let best: ActivityTemplate | null = null
    let bestScore = -Infinity
    for (const scored of ctx.ranked) {
      const t = scored.template
      if (t.mealSlot !== slot) continue
      const used = ctx.mealUse.get(t.id) ?? 0
      let s = scored.score - used * 25
      if (lastArea && t.area === lastArea) s += ctx.pace.areaBonus
      if (s > bestScore) {
        bestScore = s
        best = t
      }
    }
    return best
  }

  let majors = 0
  // eslint-disable-next-line no-constant-condition
  while (true) {
    const meal = pending[0]

    // A meal is due once the clock has reached its window, give or take the
    // walk to get there.
    if (meal && clock + 25 >= meal.start) {
      const pick = pickMeal(meal.slot)
      if (pick && wouldEnd(pick, true, meal.start) <= mealDeadline) {
        place(pick, true, meal.start)
      }
      pending.shift()
      continue
    }

    if (majors >= target) break

    // Fit against the *end* of the meal window, not its start. Lunch can slide
    // to half past one; measuring against noon leaves a gap too small for
    // anything and produces days that are three meals and nothing else. The
    // day's hard stop still wins — on the last day that is the check-out.
    const ceiling = Math.min(meal ? meal.end : hardStop, hardStop)
    const available = ceiling - clock - ctx.pace.buffer
    const pick = available > 20 ? pickMajor(available) : null

    if (!pick) {
      if (meal) {
        const m = pickMeal(meal.slot)
        if (m && wouldEnd(m, true, meal.start) <= mealDeadline) place(m, true, meal.start)
        pending.shift()
        continue
      }
      break
    }

    place(pick, false)
    majors++
  }

  // Anything left that still fits — usually dinner after a full afternoon.
  // A meal that would land more than an hour past its window is a meal the
  // traveller would have skipped.
  for (const meal of pending) {
    if (meal.start >= hardStop) continue
    if (clock > meal.end + 60) continue
    const m = pickMeal(meal.slot)
    if (m && wouldEnd(m, true, meal.start) <= mealDeadline) place(m, true, meal.start)
  }

  return [...items, ...tail]
}

/**
 * Re-lays a day on the clock after an activity is removed or swapped.
 * Fixtures keep their times; everything else flows around them.
 */
export function rescheduleDay(day: ItineraryDay, request: TripRequest): ItineraryDay {
  const pace = PACES[request.travelStyle]
  let clock: number | null = day.activities[0]?.fixed ? null : pace.dayStart

  const activities = day.activities.map((activity, i) => {
    if (activity.fixed) {
      // `activity.time` was already wrapped mod 1440 by `toClock` when this
      // fixture was created — `dayOffset` (see `lib/types.ts#Activity`) is
      // what lets us recover its true absolute position here rather than
      // silently treating a past-midnight fixture as if it were still on
      // day 1, which would understate `clock` and corrupt every activity
      // scheduled after it.
      const end = fromClock(activity.time) + (activity.dayOffset ?? 0) * 1440 + activity.duration
      clock = clock === null ? end : Math.max(clock, end)
      return activity
    }
    const travel = i === 0 ? 0 : activity.travelMinutes || pace.buffer
    const start =
      clock === null ? fromClock(activity.time) + (activity.dayOffset ?? 0) * 1440 : clock + travel
    clock = start + activity.duration
    const dayOffset = Math.floor(start / 1440)
    const { dayOffset: _stale, ...rest } = activity
    return {
      ...rest,
      time: toClock(start),
      endTime: toClock(start + activity.duration),
      ...(dayOffset !== 0 ? { dayOffset } : {}),
    }
  })

  return { ...day, activities, ...describeDay(day.day, kindOf(day), activities, request) }
}

export function kindOf(day: ItineraryDay): DayKind {
  const first = day.activities[0]
  const last = day.activities[day.activities.length - 1]
  if (first?.fixed && first.category === 'Travel' && first.title.startsWith('Arrive')) return 'arrival'
  if (last?.fixed && last.title.startsWith('Depart')) return 'departure'
  return 'normal'
}

// ---------------------------------------------------------------- naming

const DAY_TITLES: Record<ActivityCategory, string[]> = {
  Food: ['Eating through {area}', '{area}, one plate at a time', 'A day built around lunch'],
  Culture: ['{area} and its old bones', 'Halls, shrines, and quiet rooms', 'The formal side of {area}'],
  Nature: ['Green hours in {area}', 'Out of the concrete', 'Air, water, and {area}'],
  Photography: ['{area} in the right light', 'Chasing the good light', 'A day for the camera'],
  Shopping: ['The shopfronts of {area}', 'Markets and makers', 'A slow browse through {area}'],
  Nightlife: ['{area} after dark', 'The late shift', 'Night moves in {area}'],
  Travel: ['Moving day'],
  Stay: ['A quiet day in {area}'],
}

const PACE_WORD = { relaxed: 'unhurried', balanced: 'steady', packed: 'full' } as const

export function describeDay(
  dayNumber: number,
  kind: DayKind,
  activities: Activity[],
  request: TripRequest,
): Pick<ItineraryDay, 'title' | 'city' | 'summary'> {
  const destination = request.destination
  const real = activities.filter((a) => !a.fixed)
  const headline = real.filter((a) => a.category !== 'Food')
  // Name the day after where you actually spent it, not where you had breakfast.
  const city =
    dominant(headline.map((a) => a.area)) ??
    dominant(real.map((a) => a.area)) ??
    destination.gateway.arrivalArea
  const majors = headline.length

  if (kind === 'arrival') {
    // Day one is named for where the transfer drops you, not for whichever
    // neighbourhood the evening activity happens to sit in.
    const base = destination.gateway.arrivalArea
    return {
      title: `Arrival & ${base}`,
      city: base,
      summary: `Land, drop bags, and let ${base} do the introductions.`,
    }
  }

  if (kind === 'departure') {
    return {
      title: `Last hours in ${destination.name}`,
      city,
      summary: 'One more thing worth doing, then the airport.',
    }
  }

  const category = (dominant(headline.map((a) => a.category)) ?? 'Culture') as ActivityCategory
  const bank = DAY_TITLES[category] ?? DAY_TITLES.Culture
  const title = bank[dayNumber % bank.length].replace('{area}', city)

  const count = real.length
  return {
    title,
    city,
    summary: `${count} ${count === 1 ? 'stop' : 'stops'} around ${city}, at a ${PACE_WORD[request.travelStyle]} pace${
      majors === 0 ? ' with the day left open' : ''
    }.`,
  }
}

function dominant<T>(values: T[]): T | null {
  if (values.length === 0) return null
  const counts = new Map<T, number>()
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1)
  let best: T | null = null
  let bestCount = -1
  for (const [value, count] of counts) {
    if (count > bestCount) {
      bestCount = count
      best = value
    }
  }
  return best
}

// ------------------------------------------------------------- conversion

export function toActivity(
  template: ActivityTemplate,
  start: number,
  duration: number,
  travel: number,
  dayNumber: number,
  seq: number,
): Activity {
  const dayOffset = Math.floor(start / 1440)
  return {
    id: `d${dayNumber}-${seq}-${template.id}`,
    templateId: template.id,
    time: toClock(start),
    endTime: toClock(start + duration),
    title: template.name,
    glyph: template.glyph,
    location: template.location,
    duration,
    cost: template.priceLabel,
    estimatedCost: template.estimatedCost,
    category: template.category,
    area: template.area,
    rating: template.rating,
    description: template.description,
    tint: template.tint,
    image: template.image,
    travelMinutes: travel,
    verification: template.verification,
    ...(dayOffset !== 0 ? { dayOffset } : {}),
  }
}

function fixture(opts: {
  key: string
  dayNumber: number
  seq: number
  title: string
  glyph: string
  category: ActivityCategory
  area: string
  location: string
  start: number
  duration: number
  cost: number
  price: string
  description: string
}): Activity {
  const tint = opts.category === 'Stay' ? '#173f49' : '#0c2129'
  const dayOffset = Math.floor(opts.start / 1440)
  return {
    id: `d${opts.dayNumber}-${opts.seq}-${opts.key}`,
    time: toClock(opts.start),
    endTime: toClock(opts.start + opts.duration),
    title: opts.title,
    glyph: opts.glyph,
    location: opts.location,
    duration: opts.duration,
    cost: opts.price,
    estimatedCost: opts.cost,
    category: opts.category,
    area: opts.area,
    description: opts.description,
    tint,
    image: `https://placehold.co/640x480/${tint.replace('#', '')}/${tint.replace('#', '')}/png`,
    travelMinutes: 0,
    fixed: true,
    verification: FIXTURE_VERIFICATION,
    ...(dayOffset !== 0 ? { dayOffset } : {}),
  }
}

/** Re-derives a day's naming without rescheduling — used after a swap. */
export function renameDay(day: ItineraryDay, request: TripRequest): ItineraryDay {
  return { ...day, ...describeDay(day.day, kindOf(day), day.activities, request) }
}

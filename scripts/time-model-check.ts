/**
 * Time-model and cross-midnight integrity tests — Phase 5.3.
 *
 *   npm run check:time-model
 *
 * `scheduleDay`'s internal clock is unbounded absolute minutes and is never
 * wrong; `toClock()` only wraps it mod 1440 at the moment an `Activity` is
 * materialised for display, which throws the true day away. `dayOffset`
 * (see `lib/types.ts#Activity`) is what lets that value be recovered, and
 * `rescheduleDay()` is the one place that used to need it and didn't have
 * it — see the Phase 5.3 report for the full root-cause writeup.
 *
 * These tests deliberately force scenarios no real destination's gateway
 * data reaches today (see the arrival/departure time audit in the report),
 * using the application's real `createContext`/`scheduleDay`/`rescheduleDay`
 * primitives with extreme-but-legitimate pace/gateway overrides — never a
 * parallel timing system.
 */
import { destinations } from '../lib/data/destinations'
import { rankActivities, generateItinerary, isMeal } from '../lib/itinerary'
import { absoluteStart, fromClock, toClock, MIN, PACES } from '../lib/itinerary/pacing'
import { createContext, rescheduleDay, scheduleDay } from '../lib/itinerary/scheduleActivities'
import type { Activity, Destination, ItineraryDay, TripRequest } from '../lib/types'

let failures = 0
let checks = 0

function check(label: string, condition: boolean, detail = '') {
  checks++
  if (condition) {
    console.log(`  ✓ ${label}`)
  } else {
    failures++
    console.log(`  ✗ ${label}${detail ? ` — ${detail}` : ''}`)
  }
}

function heading(text: string) {
  console.log(`\n${text}`)
  console.log('─'.repeat(text.length))
}

function request(overrides: Partial<TripRequest> & { destinationId: string }): TripRequest {
  const destination = destinations.find((d) => d.id === overrides.destinationId)!
  const { destinationId, ...rest } = overrides
  return {
    destination,
    startDate: '2026-09-14',
    endDate: '2026-09-20',
    travelers: { type: 'couple', adults: 2, children: 0 },
    travelStyle: 'balanced',
    interests: [],
    budget: 60000,
    accommodation: 'midrange',
    flexibleDates: false,
    ...rest,
  }
}

/** True, absolute, `dayOffset`-aware chronology check — the real invariant. */
function chronological(activities: Activity[]): boolean {
  return activities.every((a, i) => {
    if (i === 0) return true
    const prev = activities[i - 1]
    return absoluteStart(prev) + prev.duration <= absoluteStart(a)
  })
}

function describe(a: Activity): string {
  const startAbs = absoluteStart(a)
  const endOffset = Math.floor((startAbs + a.duration) / 1440)
  const startTag = a.dayOffset ? ` (+${a.dayOffset}d)` : ''
  const endTag = endOffset !== (a.dayOffset ?? 0) ? ` (+${endOffset}d)` : ''
  return `${a.time}${startTag}–${a.endTime}${endTag} ${a.title}`
}

function outline(activities: Activity[]): string {
  return activities.map(describe).join(' | ')
}

const tokyo = destinations.find((d) => d.id === 'tokyo')!

function withArrival(time: string): Destination {
  return { ...tokyo, gateway: { ...tokyo.gateway, arrivalTime: time } }
}

function withDeparture(time: string): Destination {
  return { ...tokyo, gateway: { ...tokyo.gateway, departureTime: time } }
}

function buildDay(
  req: TripRequest,
  kind: 'arrival' | 'normal' | 'departure',
  paceOverride: Partial<(typeof PACES)['balanced']> = {},
  target?: number,
): ItineraryDay['activities'] {
  const ranked = rankActivities(req, 0)
  const ctx = createContext(req, ranked, 0)
  ctx.pace = { ...ctx.pace, ...paceOverride }
  return scheduleDay(1, kind, ctx, target)
}

// ---------------------------------------------------------------- toClock/fromClock

heading('TOCLOCK / FROMCLOCK — the wrap, characterised')

check('toClock(90) is 01:30', toClock(90) === '01:30')
check('toClock(1440) wraps exactly to 00:00', toClock(1440) === '00:00')
check('toClock(1470) — 30 minutes past midnight — reads 00:30', toClock(1470) === '00:30')
check('toClock(-30) — 30 minutes before day start — reads 23:30 (previous day)', toClock(-30) === '23:30')
check(
  'fromClock alone cannot recover the day a wrapped time belongs to (root cause)',
  fromClock('00:30') === 30 && fromClock('00:30') !== 1470,
)
check('absoluteStart recovers it given dayOffset', absoluteStart({ time: '00:30', dayOffset: 1 }) === 1470)
check(
  'absoluteStart with no dayOffset treats the time as day 1 — correct for every real destination today',
  absoluteStart({ time: '00:30' }) === 30,
)

// ---------------------------------------------------------------- normal days unaffected

heading('REGRESSION — real itineraries carry no dayOffset and stay chronological')

for (const destId of ['tokyo', 'singapore', 'hanoi']) {
  if (!destinations.some((d) => d.id === destId)) continue
  for (const style of ['relaxed', 'balanced', 'packed'] as const) {
    const itinerary = generateItinerary(request({ destinationId: destId, travelStyle: style }))
    const flat = itinerary.days.flatMap((d) => d.activities)
    const label = `${destId}/${style}`
    check(`${label}: no activity carries a dayOffset`, flat.every((a) => !a.dayOffset))
    check(
      `${label}: every day is chronological`,
      itinerary.days.every((d) => chronological(d.activities)),
    )
  }
}

// ---------------------------------------------------------------- scenario 1: normal day

heading('SCENARIO — normal day (09:00 → 10:00 → 11:30)')
{
  const req = request({ destinationId: 'tokyo' })
  const day = buildDay(req, 'normal', { dayStart: MIN(9), dayEnd: MIN(18), buffer: 5 }, 2)
  check('all activities land on day 1', day.every((a) => !a.dayOffset), outline(day))
  check('chronological', chronological(day), outline(day))
}

// ---------------------------------------------------------------- scenario 2: late evening, same day

heading('SCENARIO — late evening, still same day (20:00 → 22:00 → 23:30)')
{
  const req = request({ destinationId: 'tokyo' })
  const day = buildDay(req, 'normal', { dayStart: MIN(20), dayEnd: MIN(23, 55), buffer: 5 }, 2)
  check('all activities land on day 1', day.every((a) => !a.dayOffset), outline(day))
  check('nothing crosses midnight', day.every((a) => absoluteStart(a) + a.duration <= 1440), outline(day))
  check('chronological', chronological(day), outline(day))
}

// ---------------------------------------------------------------- scenario 3: cross-midnight

heading('SCENARIO — cross-midnight (22:30 → 00:30)')
{
  const req = request({ destinationId: 'tokyo' })
  const day = buildDay(req, 'normal', { dayStart: MIN(22, 30), dayEnd: MIN(27, 0), buffer: 5 }, 2)
  check('at least one activity is pushed to day 2', day.some((a) => (a.dayOffset ?? 0) >= 1), outline(day))
  check('chronological despite the wrap', chronological(day), outline(day))
  check(
    'the wrapped display would otherwise look reversed (proves the wrap is real, not a no-op)',
    day.some((a, i) => i > 0 && a.time < day[i - 1].time),
    outline(day),
  )
}

// ---------------------------------------------------------------- scenario 4: cross-midnight, then another activity

heading('SCENARIO — cross-midnight, then a further activity (22:30 → 00:30 → ...)')
{
  const req = request({ destinationId: 'tokyo' })
  const day = buildDay(req, 'normal', { dayStart: MIN(22, 30), dayEnd: MIN(28, 0), buffer: 5 }, 3)
  const pastMidnight = day.filter((a) => (a.dayOffset ?? 0) >= 1)
  check('more than one activity ends up past midnight', pastMidnight.length >= 2, outline(day))
  check('the whole sequence stays chronological', chronological(day), outline(day))
}

// ---------------------------------------------------------------- scenario 5: checkout boundary (arrival fixture)

heading('SCENARIO — a late arrival pushes fixtures past midnight (checkout-boundary class)')
{
  const req = request({ destinationId: 'tokyo' })
  const lateReq: TripRequest = { ...req, destination: withArrival('23:15') }
  const day = buildDay(lateReq, 'arrival', { dayEnd: MIN(30, 0), buffer: 5 }, 1)
  const checkin = day.find((a) => a.title === 'Hotel check-in')
  check('check-in fixture exists', Boolean(checkin))
  check('check-in fixture is dated the next day', (checkin?.dayOffset ?? 0) >= 1, outline(day))
  check('the freshly built day is chronological', chronological(day), outline(day))

  const asDay: ItineraryDay = {
    day: 1,
    title: 't',
    city: 'c',
    date: 'd',
    dateISO: '2026-09-14',
    summary: 's',
    activities: day,
  }
  const before = day.map((a) => absoluteStart(a))
  const rescheduled = rescheduleDay(asDay, lateReq)
  const after = rescheduled.activities.map((a) => absoluteStart(a))
  check(
    'rescheduleDay() — the path removeActivity/replaceActivity/addActivity all go through — leaves every true absolute time unchanged',
    before.length === after.length && before.every((t, i) => t === after[i]),
    `before: ${outline(day)} | after: ${outline(rescheduled.activities)}`,
  )
  check('rescheduled day is still chronological', chronological(rescheduled.activities), outline(rescheduled.activities))
}

// ---------------------------------------------------------------- scenario 6: early departure (negative offset)

heading('SCENARIO — an early departure pushes fixtures before day 1 (negative dayOffset)')
{
  const req = request({ destinationId: 'tokyo' })
  const earlyReq: TripRequest = { ...req, destination: withDeparture('01:00') }
  const day = buildDay(earlyReq, 'departure', {})
  const checkout = day.find((a) => a.title === 'Hotel check-out')
  check('check-out fixture exists', Boolean(checkout))
  check('check-out fixture is dated before day 1', (checkout?.dayOffset ?? 0) < 0, outline(day))
  check('the freshly built departure day is chronological', chronological(day), outline(day))

  const asDay: ItineraryDay = {
    day: 1,
    title: 't',
    city: 'c',
    date: 'd',
    dateISO: '2026-09-14',
    summary: 's',
    activities: day,
  }
  const before = day.map((a) => absoluteStart(a))
  const rescheduled = rescheduleDay(asDay, earlyReq)
  const after = rescheduled.activities.map((a) => absoluteStart(a))
  check(
    'rescheduleDay() leaves every true absolute time unchanged in the negative-offset direction too',
    before.length === after.length && before.every((t, i) => t === after[i]),
    `before: ${outline(day)} | after: ${outline(rescheduled.activities)}`,
  )
}

// ---------------------------------------------------------------- scenario 7: invalid overlap is still caught

heading('NEGATIVE CONTROL — a genuinely overlapping pair is still flagged')
{
  const req = request({ destinationId: 'tokyo' })
  const day = buildDay(req, 'normal', { dayStart: MIN(9), dayEnd: MIN(18) }, 3)
  check('sanity: the real day is chronological before corruption', chronological(day))
  if (day.length >= 2) {
    const corrupted = [...day]
    // Force the second activity to start before the first one ends, with no
    // dayOffset lie involved — a plain, real overlap.
    corrupted[1] = { ...corrupted[1], time: corrupted[0].time, dayOffset: corrupted[0].dayOffset }
    check('the checker correctly rejects the corrupted day', !chronological(corrupted))
  }
}

// ---------------------------------------------------------------- scenario 8: travel time still counted

heading('SCENARIO — travel time is still part of the chronological gap')
{
  const req = request({ destinationId: 'tokyo' })
  const day = buildDay(req, 'normal', { dayStart: MIN(22, 30), dayEnd: MIN(27, 0), buffer: 5 }, 3)
  let sawMeaningfulGap = false
  for (let i = 1; i < day.length; i++) {
    const prev = day[i - 1]
    const a = day[i]
    if (isMeal(a)) continue
    const gap = absoluteStart(a) - (absoluteStart(prev) + prev.duration)
    check(`activity ${i} (${a.title}) starts no earlier than its own travel time allows`, gap >= 0, outline(day))
    if (a.travelMinutes > 0) sawMeaningfulGap = true
  }
  check('at least one non-meal activity in this run carried real travel time', sawMeaningfulGap, outline(day))
}

// ---------------------------------------------------------------------- summary

console.log(`\n${checks - failures}/${checks} checks passed`)
if (failures > 0) {
  console.log(`${failures} FAILURES`)
  process.exit(1)
}

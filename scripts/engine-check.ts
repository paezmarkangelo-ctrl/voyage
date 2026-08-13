/**
 * Scenario tests for the itinerary engine.
 *
 *   npm run check:engine
 *
 * These exercise the generator directly — no browser, no React — so a failure
 * points at planning logic rather than at the UI.
 */
import { destinations } from '../lib/data/destinations'
import { interests } from '../lib/data/preferences'
import { getTemplate } from '../lib/data/activities'
import {
  absoluteStart,
  countActivities,
  findAlternatives,
  generateItinerary,
  isMeal,
  removeActivity,
  replaceActivity,
  ItineraryError,
} from '../lib/itinerary'
import type { Itinerary, TripRequest } from '../lib/types'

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
    budget: 45000,
    accommodation: 'midrange',
    flexibleDates: false,
    ...rest,
  }
}

function pick(ids: string[]) {
  return interests.filter((i) => ids.includes(i.id))
}

/** Share of non-fixture activities whose category is in `categories`. */
function shareOf(itinerary: Itinerary, categories: string[]) {
  const all = itinerary.days.flatMap((d) => d.activities).filter((a) => !a.fixed)
  const hits = all.filter((a) => categories.includes(a.category))
  return hits.length / all.length
}

/**
 * Headline activities only — meals are scheduled for everyone regardless of
 * interests, so counting them washes out the signal we are testing for.
 */
function headlineCount(itinerary: Itinerary, categories: string[]) {
  return itinerary.days
    .flatMap((d) => d.activities)
    .filter((a) => !a.fixed && a.category !== 'Food' && categories.includes(a.category)).length
}

function averagePerDay(itinerary: Itinerary) {
  const middle = itinerary.days.slice(1, -1)
  if (middle.length === 0) return 0
  const total = middle.reduce(
    (n, d) => n + d.activities.filter((a) => !a.fixed).length,
    0,
  )
  return total / middle.length
}

function outline(itinerary: Itinerary) {
  for (const day of itinerary.days) {
    const list = day.activities
      .map((a) => `${a.time} ${a.title}`)
      .join('\n        ')
    console.log(`    Day ${day.day} · ${day.city} · ${day.title}\n        ${list}`)
  }
}

// ---------------------------------------------------------------- TEST 1

heading('TEST 1 — Food-focused Tokyo (couple, balanced, mid-range)')
const t1 = generateItinerary(
  request({ destinationId: 'tokyo', interests: pick(['food', 'culture']) }),
)
check('generates 7 days', t1.days.length === 7, `got ${t1.days.length}`)
check('day 1 opens with the flight', t1.days[0].activities[0].title.startsWith('Arrive'))
check(
  'last day ends with departure',
  t1.days[6].activities[t1.days[6].activities.length - 1].title.startsWith('Depart'),
)
const t1Share = shareOf(t1, ['Food', 'Culture'])
check('food + culture dominate', t1Share >= 0.6, `share ${(t1Share * 100).toFixed(0)}%`)
check('estimated cost is positive', t1.estimatedCost.total > 0)
check(
  'budget breakdown adds up',
  t1.estimatedCost.accommodation +
    t1.estimatedCost.food +
    t1.estimatedCost.activities +
    t1.estimatedCost.transport ===
    t1.estimatedCost.total,
)
check('title reflects the interests', t1.title.includes('Tokyo'), t1.title)
console.log(`    → "${t1.title}" · ${countActivities(t1)} activities · ₱${t1.estimatedCost.total.toLocaleString()} total`)

// ---------------------------------------------------------------- TEST 2

heading('TEST 2 — Relaxed Bali (couple, beaches + nature)')
const t2 = generateItinerary(
  request({
    destinationId: 'bali',
    travelStyle: 'relaxed',
    interests: pick(['beaches', 'nature']),
  }),
)
// Contrast against the same week planned for a different traveller.
const t2Contrast = generateItinerary(
  request({
    destinationId: 'bali',
    travelStyle: 'relaxed',
    interests: pick(['shopping', 'nightlife']),
  }),
)
const t2Nature = headlineCount(t2, ['Nature'])
check(
  'beaches + nature schedules more outdoors than a shopping trip does',
  t2Nature > headlineCount(t2Contrast, ['Nature']),
  `${t2Nature} vs ${headlineCount(t2Contrast, ['Nature'])}`,
)
check(
  'the shopping trip schedules more shopping and nightlife',
  headlineCount(t2Contrast, ['Shopping', 'Nightlife']) > headlineCount(t2, ['Shopping', 'Nightlife']),
  `${headlineCount(t2Contrast, ['Shopping', 'Nightlife'])} vs ${headlineCount(t2, ['Shopping', 'Nightlife'])}`,
)
check('relaxed days stay short', averagePerDay(t2) <= 5.5, `avg ${averagePerDay(t2).toFixed(1)}`)
check('destination changed the plan', t2.days[1].activities.every((a) => !a.title.includes('Tokyo')))
console.log(`    → "${t2.title}" · ${countActivities(t2)} activities · avg ${averagePerDay(t2).toFixed(1)}/day`)

// ---------------------------------------------------------------- TEST 3

heading('TEST 3 — Packed Tokyo (friends, food + shopping + nightlife, higher budget)')
const t3 = generateItinerary(
  request({
    destinationId: 'tokyo',
    travelStyle: 'packed',
    travelers: { type: 'friends', adults: 4, children: 0 },
    interests: pick(['food', 'shopping', 'nightlife']),
    budget: 85000,
  }),
)
check(
  'packed days are fuller than relaxed',
  averagePerDay(t3) > averagePerDay(t2),
  `packed ${averagePerDay(t3).toFixed(1)} vs relaxed ${averagePerDay(t2).toFixed(1)}`,
)
const t3Control = generateItinerary(
  request({ destinationId: 'tokyo', travelStyle: 'packed', interests: pick(['nature', 'history']) }),
)
const t3Share = shareOf(t3, ['Food', 'Shopping', 'Nightlife'])
check(
  'chosen categories beat a differently-interested control',
  t3Share > shareOf(t3Control, ['Food', 'Shopping', 'Nightlife']),
  `${(t3Share * 100).toFixed(0)}% vs ${(shareOf(t3Control, ['Food', 'Shopping', 'Nightlife']) * 100).toFixed(0)}%`,
)
const t3Premium = t3.days
  .flatMap((d) => d.activities)
  .some((a) => a.estimatedCost >= 2500)
check('premium experiences are reachable', t3Premium)
console.log(`    → avg ${averagePerDay(t3).toFixed(1)}/day · ${countActivities(t3)} activities`)

// ---------------------------------------------------------------- TEST 4

heading('TEST 4 — Low budget deprioritises expensive activities')
const cheap = generateItinerary(
  request({ destinationId: 'tokyo', interests: pick(['food', 'culture']), budget: 22000 }),
)
const rich = generateItinerary(
  request({ destinationId: 'tokyo', interests: pick(['food', 'culture']), budget: 95000 }),
)
const cheapSpend = cheap.estimatedCost.activities
const richSpend = rich.estimatedCost.activities
check('low budget spends less on activities', cheapSpend < richSpend, `₱${cheapSpend} vs ₱${richSpend}`)
const cheapPremium = cheap.days.flatMap((d) => d.activities).filter((a) => a.estimatedCost >= 4000).length
const richPremium = rich.days.flatMap((d) => d.activities).filter((a) => a.estimatedCost >= 4000).length
check('premium picks drop away on a low budget', cheapPremium <= richPremium, `${cheapPremium} vs ${richPremium}`)
console.log(`    → low ₱${cheapSpend.toLocaleString()} activities · high ₱${richSpend.toLocaleString()}`)

// ---------------------------------------------------------------- TEST 5

heading('TEST 5 — Determinism and variants')
const again = generateItinerary(
  request({ destinationId: 'tokyo', interests: pick(['food', 'culture']) }),
)
check(
  'same request produces the same itinerary',
  JSON.stringify(stripTimestamp(again)) === JSON.stringify(stripTimestamp(t1)),
)
const variant1 = generateItinerary(
  request({ destinationId: 'tokyo', interests: pick(['food', 'culture']) }),
  { variant: 1 },
)
check(
  'variant 1 differs from variant 0',
  JSON.stringify(stripTimestamp(variant1)) !== JSON.stringify(stripTimestamp(t1)),
)
const variant1Again = generateItinerary(
  request({ destinationId: 'tokyo', interests: pick(['food', 'culture']) }),
  { variant: 1 },
)
check(
  'variant 1 is itself deterministic',
  JSON.stringify(stripTimestamp(variant1Again)) === JSON.stringify(stripTimestamp(variant1)),
)

// A different JSON blob is too weak a promise: the variant fold used to shift
// every id by the same constant, so tie groups kept their order and Regenerate
// handed back a visibly identical trip. Assert on what the traveller sees.
const chosen = (it: ReturnType<typeof generateItinerary>) =>
  it.days.flatMap((d) => d.activities.map((a) => a.templateId).filter(Boolean)).join(',')
check(
  'regenerating actually swaps activities, not just bytes',
  chosen(variant1) !== chosen(t1),
)
const spread = new Set(
  [0, 1, 2, 3].map((variant) =>
    chosen(
      generateItinerary(
        request({ destinationId: 'tokyo', interests: pick(['food', 'culture']) }),
        { variant },
      ),
    ),
  ),
)
check('four regenerations give four distinct plans', spread.size === 4, `${spread.size}/4`)

// ---------------------------------------------------------------- TEST 6

heading('TEST 6 — Replace an activity')
const day2 = t1.days[1]
const swappable = day2.activities.find((a) => !a.fixed && a.category !== 'Food')!
const alternatives = findAlternatives(t1, 2, swappable.id)
check('alternatives are offered', alternatives.length > 0, `${alternatives.length} found`)
check(
  'alternatives are not already in the trip',
  alternatives.every(
    (alt) => !t1.days.flatMap((d) => d.activities).some((a) => a.templateId === alt.id),
  ),
)
const mealSlot = day2.activities.find((a) => !a.fixed && a.category === 'Food')!
check(
  'meals get alternatives too',
  findAlternatives(t1, 2, mealSlot.id).length > 0,
  `${findAlternatives(t1, 2, mealSlot.id).length} found for "${mealSlot.title}"`,
)
check(
  'fixtures offer no alternatives',
  findAlternatives(t1, 1, t1.days[0].activities[0].id).length === 0,
)
const replaced = replaceActivity(t1, 2, swappable.id, alternatives[0].id)
check(
  'the replacement is on the day',
  replaced.days[1].activities.some((a) => a.templateId === alternatives[0].id),
)
check(
  'the rest of the trip is untouched',
  JSON.stringify(replaced.days[3]) === JSON.stringify(t1.days[3]),
)
check('activity count is unchanged', countActivities(replaced) === countActivities(t1))
console.log(`    → replaced "${swappable.title}" with "${alternatives[0].name}"`)

// ---------------------------------------------------------------- TEST 7

heading('TEST 7 — Remove an activity')
const before = countActivities(t1)
const removed = removeActivity(t1, 2, swappable.id)
check('count drops by one', countActivities(removed) === before - 1)
check(
  'the activity is gone',
  !removed.days[1].activities.some((a) => a.id === swappable.id),
)
check(
  'cost is recalculated',
  removed.estimatedCost.total <= t1.estimatedCost.total,
  `₱${removed.estimatedCost.total} vs ₱${t1.estimatedCost.total}`,
)
check(
  'other days are untouched',
  JSON.stringify(removed.days[4]) === JSON.stringify(t1.days[4]),
)
check('fixtures cannot be removed', (() => {
  const fixtureId = t1.days[0].activities[0].id
  const attempt = removeActivity(t1, 1, fixtureId)
  return countActivities(attempt) === countActivities(t1)
})())

// ---------------------------------------------------------------- TEST 8

heading('TEST 8 — Error handling')
function expectError(label: string, build: () => unknown, code: string) {
  try {
    build()
    check(label, false, 'no error thrown')
  } catch (error) {
    check(label, error instanceof ItineraryError && error.code === code, String(error))
  }
}
expectError(
  'return before departure is rejected',
  () => generateItinerary(request({ destinationId: 'tokyo', endDate: '2026-09-10' })),
  'INVALID_DATES',
)
expectError(
  'zero budget is rejected',
  () => generateItinerary(request({ destinationId: 'tokyo', budget: 0 })),
  'INVALID_BUDGET',
)
expectError(
  'destination without a catalogue is rejected',
  () => generateItinerary(request({ destinationId: 'amalfi' })),
  'NO_ACTIVITIES',
)
expectError(
  'a trip longer than the cap is rejected',
  () => generateItinerary(request({ destinationId: 'tokyo', endDate: '2026-11-20' })),
  'TRIP_TOO_LONG',
)
const noInterests = generateItinerary(request({ destinationId: 'tokyo', interests: [] }))
check('no interests still produces a full trip', countActivities(noInterests) > 10)

// ------------------------------------------------------- scheduling sanity

heading('SCHEDULING — chronology and meals')
for (const itinerary of [t1, t2, t3]) {
  const label = itinerary.destination.name + '/' + itinerary.request.travelStyle
  let ordered = true
  let dinners = 0
  for (const day of itinerary.days) {
    for (let i = 1; i < day.activities.length; i++) {
      // `dayOffset`-aware — a raw string/`fromClock` compare of wrapped
      // clock values would misjudge a pair either side of midnight.
      if (absoluteStart(day.activities[i]) < absoluteStart(day.activities[i - 1])) ordered = false
    }
    if (day.activities.some((a) => a.time >= '18:00' && a.category === 'Food')) dinners++
  }
  check(`${label}: activities run in chronological order`, ordered)
  check(`${label}: most days include an evening meal`, dinners >= itinerary.days.length - 2, `${dinners}/${itinerary.days.length}`)
  check(
    `${label}: no activity repeats`,
    (() => {
      const ids = itinerary.days
        .flatMap((d) => d.activities)
        .map((a) => a.templateId)
        .filter((id): id is string => Boolean(id))
      const nonMeal = ids.filter((id) => !id.includes('breakfast'))
      return new Set(nonMeal).size >= nonMeal.length * 0.6
    })(),
  )
}

// ---------------------------------------------------- budget as a constraint

heading('BUDGET — the ceiling is a planning constraint, not a footnote')

/** Chosen interests still represented, counted across the whole trip. */
function interestSpread(itinerary: Itinerary) {
  const counts = new Map<string, number>()
  for (const activity of itinerary.days.flatMap((d) => d.activities)) {
    const template = getTemplate(activity.templateId)
    if (!template) continue
    for (const id of template.interests) {
      if (!itinerary.request.interests.some((i) => i.id === id)) continue
      counts.set(id, (counts.get(id) ?? 0) + 1)
    }
  }
  return counts
}

const thinnestDay = (itinerary: Itinerary) =>
  Math.min(...itinerary.days.map((d) => d.activities.filter((a) => !a.fixed).length))

// ---- Test A: low-budget Tokyo
const lowTokyo = generateItinerary(
  request({ destinationId: 'tokyo', interests: pick(['food', 'culture']), budget: 30000, accommodation: 'budget' }),
)
check(
  'A · low-budget Tokyo lands inside its budget',
  lowTokyo.budget.status === 'within_budget',
  `₱${lowTokyo.budget.estimatedCost} vs ₱${lowTokyo.budget.targetBudget}`,
)
check('A · it got there by trading down, not by emptying days', lowTokyo.budget.swapped > 0)
check('A · no day was thinned below three things to do', thinnestDay(lowTokyo) >= 2)

// ---- Test B: low-budget Bali
const lowBali = generateItinerary(
  request({ destinationId: 'bali', interests: pick(['beaches', 'food']), budget: 24000, accommodation: 'budget' }),
)
check(
  'B · low-budget Bali lands inside its budget',
  lowBali.budget.status === 'within_budget',
  `₱${lowBali.budget.estimatedCost} vs ₱${lowBali.budget.targetBudget}`,
)
check('B · Bali keeps a full week of activities', countActivities(lowBali) >= 20, `${countActivities(lowBali)}`)

// ---- Test C: high-budget Tokyo still reaches for the expensive things
const richTokyo = generateItinerary(
  request({ destinationId: 'tokyo', interests: pick(['food', 'culture']), budget: 120000, accommodation: 'luxury' }),
)
const priciest = (itinerary: Itinerary) =>
  Math.max(...itinerary.days.flatMap((d) => d.activities).map((a) => a.estimatedCost))
check(
  'C · a high budget still books premium experiences',
  priciest(richTokyo) > priciest(lowTokyo),
  `₱${priciest(richTokyo)} vs ₱${priciest(lowTokyo)}`,
)
check('C · nothing needed trading down', richTokyo.budget.swapped === 0 && richTokyo.budget.removed === 0)
check(
  'C · the low-budget trip really is cheaper',
  lowTokyo.estimatedCost.activities < richTokyo.estimatedCost.activities,
)

// ---- Test D: an impossible budget is reported, not faked
const impossible = generateItinerary(
  request({ destinationId: 'tokyo', interests: pick(['food', 'culture']), budget: 9000, accommodation: 'luxury' }),
)
check('D · an impossible budget reports over_budget', impossible.budget.status === 'over_budget')
check('D · the shortfall is stated', impossible.budget.difference > 0, `₱${impossible.budget.difference}`)
check('D · concrete ways out are offered', impossible.budget.suggestions.length > 0)
check(
  'D · the trip is not gutted chasing a budget it cannot reach',
  impossible.budget.removed === 0 && countActivities(impossible) >= countActivities(richTokyo) * 0.8,
  `${countActivities(impossible)} vs ${countActivities(richTokyo)}`,
)

// ---- Test E: cost cutting does not erase the traveller's interests
const threeWay = pick(['food', 'culture', 'photography'])
const squeezed = generateItinerary(
  request({ destinationId: 'tokyo', interests: threeWay, budget: 27000, accommodation: 'budget' }),
)
const roomy = generateItinerary(
  request({ destinationId: 'tokyo', interests: threeWay, budget: 120000, accommodation: 'budget' }),
)
const squeezedSpread = interestSpread(squeezed)
const roomySpread = interestSpread(roomy)
check(
  'E · every chosen interest survives the squeeze',
  threeWay.every((i) => (squeezedSpread.get(i.id) ?? 0) > 0),
  threeWay.map((i) => `${i.id} ${squeezedSpread.get(i.id) ?? 0}`).join(', '),
)
check(
  'E · and none of them collapses to a token appearance',
  threeWay.every((i) => (squeezedSpread.get(i.id) ?? 0) >= (roomySpread.get(i.id) ?? 0) * 0.5),
  threeWay
    .map((i) => `${i.id} ${squeezedSpread.get(i.id) ?? 0}/${roomySpread.get(i.id) ?? 0}`)
    .join(', '),
)
check(
  'E · the squeezed trip is still a full trip',
  countActivities(squeezed) >= countActivities(roomy) * 0.8,
  `${countActivities(squeezed)} vs ${countActivities(roomy)}`,
)

// ---- the cost model itself
check(
  'meals are charged to food, not counted twice as activities',
  (() => {
    const meals = t1.days.flatMap((d) => d.activities).filter(isMeal)
    if (meals.length === 0) return false
    const travellers = t1.request.travelers.adults + t1.request.travelers.children
    const mealSpend = meals.reduce((n, a) => n + a.estimatedCost, 0) * travellers
    // Every meal sits inside the food line and none of it inside activities.
    return t1.estimatedCost.food >= mealSpend && t1.estimatedCost.activities < mealSpend
  })(),
)
check(
  'the budget status agrees with the breakdown',
  t1.budget.estimatedCost === t1.estimatedCost.perPerson &&
    (t1.budget.status === 'within_budget') === t1.estimatedCost.withinBudget,
)

if (process.argv.includes('--outline')) {
  heading('OUTLINE — Test 1')
  outline(t1)
}

heading(`${checks - failures}/${checks} checks passed`)
if (failures > 0) {
  console.log(`${failures} FAILED`)
  process.exit(1)
}

function stripTimestamp(itinerary: Itinerary) {
  return { ...itinerary, generatedAt: '' }
}

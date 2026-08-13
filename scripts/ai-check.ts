/**
 * Tests for the AI planning path — schema, id resolution, validation,
 * scheduling, and the no-key fallback.
 *
 *   npm run check:ai
 *
 * No network call is ever made here. `GEMINI_API_KEY` is deliberately left
 * unset for this whole run, so every test exercises real code: the "no API
 * key" branch of `generateAIItinerary` is not mocked, it is the actual
 * fallback path a `npm run dev` with no key takes. Everything upstream of the
 * network call — the prompt builders, the schema, the validator, the
 * scheduler reuse — is exercised directly against hand-built plans, the same
 * shape a real model response takes once parsed.
 *
 * `AI_PROVIDER_ORDER` is pinned to `gemini` alone (Phase 4.1) so the router
 * never even checks the OpenAI OAuth provider here. That provider's
 * `isAvailable()` reads real local filesystem state (`~/.codex/auth.json`),
 * and a dev machine can have real — even unrelated third-party — credentials
 * sitting there; this suite must never risk a live call using them.
 */
delete process.env.GEMINI_API_KEY
process.env.AI_PROVIDER_ORDER = 'gemini'

import { destinations } from '../lib/data/destinations'
import { interests } from '../lib/data/preferences'
import { activitiesFor, getTemplate } from '../lib/data/activities'
import { absoluteStart } from '../lib/itinerary'
import { fitToBudget } from '../lib/itinerary/budgetFitter'
import { finishItinerary, generateItinerary } from '../lib/itinerary/generateItinerary'
import { buildCandidatePool } from '../lib/ai/candidatePool'
import { buildDayBriefs } from '../lib/ai/itineraryPrompt'
import { validateAIPlan } from '../lib/ai/validateAIPlan'
import { resolveAIPlan } from '../lib/ai/resolveAIPlan'
import { generateAIItinerary } from '../lib/ai/generateAIItinerary'
import { modifyItinerary } from '../lib/ai/modifyItinerary'
import { parseTripRequest } from '../app/api/generate-itinerary/route'
import type { AIPlan, DayBrief } from '../lib/ai/types'
import type { TripRequest } from '../lib/types'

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

function pick(ids: string[]) {
  return interests.filter((i) => ids.includes(i.id))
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

// `tsx` runs this file as CommonJS, which has no top-level await — TEST I
// needs one, so everything from here down runs inside an async IIFE.
async function main() {
// ---------------------------------------------------------------- TEST A

heading('TEST A — candidate pool is destination-scoped')

const tokyoRequest = request({ destinationId: 'tokyo', interests: pick(['food', 'culture']) })
const { candidates: tokyoCandidates } = buildCandidatePool(tokyoRequest, 0)

check('every candidate belongs to Tokyo', tokyoCandidates.every((c) => c.id.startsWith('tokyo-')))
check('no Bali ids leak into a Tokyo pool', !tokyoCandidates.some((c) => c.id.startsWith('bali-')))
check('candidates omit description/rating/image fields', !('description' in tokyoCandidates[0]))
check(
  'meal candidates are present, tagged with a slot',
  tokyoCandidates.some((c) => c.mealSlot === 'breakfast'),
)

// ---------------------------------------------------------------- TEST B

heading('TEST B — day briefs follow pace')

const relaxedBriefs = buildDayBriefs(request({ destinationId: 'tokyo', travelStyle: 'relaxed' }), 5)
const packedBriefs = buildDayBriefs(request({ destinationId: 'tokyo', travelStyle: 'packed' }), 5)

check('day 1 is arrival, last day is departure', relaxedBriefs[0].kind === 'arrival' && relaxedBriefs[4].kind === 'departure')
check('relaxed normal days target fewer activities than packed', relaxedBriefs[2].targetActivities < packedBriefs[2].targetActivities)
check('relaxed normal day targets 2 (pacing.ts)', relaxedBriefs[2].targetActivities === 2)
check('packed normal day targets 6 (pacing.ts)', packedBriefs[2].targetActivities === 6)

// ---------------------------------------------------------------- TEST C

heading('TEST C — validateAIPlan rejects a malformed response')

check(
  'missing "days" array fails',
  !validateAIPlan({ foo: 'bar' }, tokyoRequest, 3, buildDayBriefs(tokyoRequest, 3)).ok,
)
check(
  'a day with a non-array activityIds fails',
  !validateAIPlan({ days: [{ day: 1, activityIds: 'not-an-array' }] }, tokyoRequest, 3, buildDayBriefs(tokyoRequest, 3)).ok,
)

// ---------------------------------------------------------------- TEST D

heading('TEST D — validateAIPlan rejects bad ids and coverage')

const tripDaysD = 3
const briefsD = buildDayBriefs(tokyoRequest, tripDaysD)

const goodPlanD: AIPlan = {
  days: [
    { day: 1, activityIds: ['tokyo-senso-ji'] },
    {
      day: 2,
      activityIds: [
        'tokyo-national-museum',
        'tokyo-shibuya-crossing',
        'tokyo-ueno-park',
        'tokyo-ramen-shinjuku',
      ],
    },
    { day: 3, activityIds: [] },
  ],
}
check('a plausible plan with real ids passes', validateAIPlan(goodPlanD, tokyoRequest, tripDaysD, briefsD).ok)

const missingDay: AIPlan = { days: [{ day: 1, activityIds: [] }, { day: 2, activityIds: [] }] }
const missingResult = validateAIPlan(missingDay, tokyoRequest, tripDaysD, briefsD)
check(
  'a plan missing a day fails with missing_day',
  !missingResult.ok && missingResult.issues.some((i) => i.code === 'missing_day'),
)

const unknownId: AIPlan = { days: [{ day: 1, activityIds: ['tokyo-does-not-exist'] }, { day: 2, activityIds: [] }, { day: 3, activityIds: [] }] }
const unknownResult = validateAIPlan(unknownId, tokyoRequest, tripDaysD, briefsD)
check(
  'an id that does not exist anywhere fails with unknown_id',
  !unknownResult.ok && unknownResult.issues.some((i) => i.code === 'unknown_id'),
)

const wrongDestination: AIPlan = { days: [{ day: 1, activityIds: ['bali-tegallalang'] }, { day: 2, activityIds: [] }, { day: 3, activityIds: [] }] }
const wrongDestResult = validateAIPlan(wrongDestination, tokyoRequest, tripDaysD, briefsD)
check(
  'a real id from a different destination fails with wrong_destination',
  !wrongDestResult.ok && wrongDestResult.issues.some((i) => i.code === 'wrong_destination'),
)

const duplicateMajor: AIPlan = {
  days: [
    { day: 1, activityIds: ['tokyo-senso-ji'] },
    { day: 2, activityIds: ['tokyo-senso-ji'] },
    { day: 3, activityIds: [] },
  ],
}
const dupResult = validateAIPlan(duplicateMajor, tokyoRequest, tripDaysD, briefsD)
check(
  'the same non-meal id on two days fails with duplicate_activity',
  !dupResult.ok && dupResult.issues.some((i) => i.code === 'duplicate_activity'),
)

const repeatedMeal: AIPlan = {
  days: [
    { day: 1, activityIds: ['tokyo-senso-ji', 'tokyo-ramen-shinjuku'] },
    {
      day: 2,
      activityIds: [
        'tokyo-national-museum',
        'tokyo-shibuya-crossing',
        'tokyo-ueno-park',
        'tokyo-ramen-shinjuku',
      ],
    },
    { day: 3, activityIds: [] },
  ],
}
check(
  'the same meal id repeated across days is allowed',
  validateAIPlan(repeatedMeal, tokyoRequest, tripDaysD, briefsD).ok,
)

// ---------------------------------------------------------------- TEST E

heading('TEST E — pace and interest coverage are enforced')

const relaxedReq = request({ destinationId: 'tokyo', travelStyle: 'relaxed', interests: pick(['food']) })
const relaxedBriefsE = buildDayBriefs(relaxedReq, 3)
const overpacked: AIPlan = {
  days: [
    { day: 1, activityIds: ['tokyo-senso-ji'] },
    {
      day: 2,
      activityIds: [
        'tokyo-national-museum',
        'tokyo-meiji-jingu',
        'tokyo-shibuya-crossing',
        'tokyo-teamlab',
        'tokyo-akihabara',
        'tokyo-ueno-park',
        'tokyo-shinjuku-gyoen',
      ],
    },
    { day: 3, activityIds: [] },
  ],
}
const paceResult = validateAIPlan(overpacked, relaxedReq, 3, relaxedBriefsE)
check(
  'a relaxed day loaded with 7 activities fails with pace_mismatch',
  !paceResult.ok && paceResult.issues.some((i) => i.code === 'pace_mismatch'),
)

const nightlifeOnlyReq = request({ destinationId: 'tokyo', interests: pick(['nightlife']) })
const noNightlifePlan: AIPlan = {
  days: [
    { day: 1, activityIds: ['tokyo-senso-ji'] },
    { day: 2, activityIds: ['tokyo-national-museum'] },
    { day: 3, activityIds: [] },
  ],
}
const interestResult = validateAIPlan(noNightlifePlan, nightlifeOnlyReq, 3, buildDayBriefs(nightlifeOnlyReq, 3))
check(
  'a chosen interest with zero coverage fails with interest_unrepresented',
  !interestResult.ok && interestResult.issues.some((i) => i.code === 'interest_unrepresented'),
)

// ---------------------------------------------------------------- TEST F

heading('TEST F — resolveAIPlan schedules through the real scheduler')

const tripDaysF = 3
const planF: AIPlan = {
  days: [
    { day: 1, activityIds: ['tokyo-omoide-yokocho'] },
    { day: 2, activityIds: ['tokyo-senso-ji', 'tokyo-national-museum', 'tokyo-ramen-shinjuku'] },
    { day: 3, activityIds: [] },
  ],
}
const resolvedDays = resolveAIPlan(planF, tokyoRequest, 0, tripDaysF)

check('resolves the exact number of trip days', resolvedDays.length === tripDaysF)
check(
  'day 1 opens with the arrival fixtures, not a chosen activity',
  resolvedDays[0].activities[0]?.fixed === true && resolvedDays[0].activities[0]?.title.startsWith('Arrive'),
)
check(
  'the last day ends with the departure fixture',
  resolvedDays[tripDaysF - 1].activities.at(-1)?.title.startsWith('Depart') ?? false,
)
check(
  'day 2 contains the ids that were chosen for it',
  ['tokyo-senso-ji', 'tokyo-national-museum', 'tokyo-ramen-shinjuku'].every((id) =>
    resolvedDays[1].activities.some((a) => a.templateId === id),
  ),
)
check(
  'no two activities on any day overlap in time',
  resolvedDays.every((day) =>
    day.activities.every((a, i) => {
      const prev = day.activities[i - 1]
      // `dayOffset`-aware — a raw `fromClock` compare of wrapped clock
      // strings would misjudge a pair either side of midnight.
      return i === 0 || absoluteStart(prev) + prev.duration <= absoluteStart(a)
    }),
  ),
)

// ---------------------------------------------------------------- TEST G

heading('TEST G — the AI path cannot fabricate a record')

const forged = {
  days: [
    { day: 1, activityIds: ['tokyo-omoide-yokocho'] },
    {
      day: 2,
      activityIds: [
        'tokyo-national-museum',
        'tokyo-shibuya-crossing',
        'tokyo-ueno-park',
        'tokyo-shinjuku-gyoen',
      ],
      // Fields no schema asked for — a stand-in for a model trying to smuggle
      // a fabricated fact past the tool call.
      name: 'The Amazing Fake Temple',
      rating: 5,
      sourceUrl: 'https://example.com/not-real',
    },
    { day: 3, activityIds: [] },
  ],
}
const forgedValidation = validateAIPlan(forged, tokyoRequest, 3, buildDayBriefs(tokyoRequest, 3))
const forgedDays = forgedValidation.ok ? resolveAIPlan(forged as AIPlan, tokyoRequest, 0, 3) : []
const realTemplate = getTemplate('tokyo-national-museum')!
const resolvedActivity = forgedDays[1]?.activities.find((a) => a.templateId === 'tokyo-national-museum')

check('the forged plan still validates (extra fields are simply not part of the schema)', forgedValidation.ok)
check(
  'the resolved activity title is the real catalogue name, not the forged one',
  resolvedActivity?.title === realTemplate.name && resolvedActivity?.title !== 'The Amazing Fake Temple',
)
check('the resolved activity carries no rating (none is verified in the catalogue)', resolvedActivity?.rating === undefined)
check(
  "the resolved activity's verification is the catalogue's own, not invented",
  resolvedActivity?.verification.status === realTemplate.verification.status,
)

// ---------------------------------------------------------------- TEST H

heading('TEST H — resolved AI days pass through the same budget fitter')

const lowBudgetReq = request({ destinationId: 'tokyo', budget: 20000, interests: pick(['food', 'culture']) })
const expensivePlan: AIPlan = {
  days: [
    { day: 1, activityIds: ['tokyo-sushi-omakase'] },
    { day: 2, activityIds: ['tokyo-sumo-practice', 'tokyo-bay-helicopter'] },
    { day: 3, activityIds: [] },
  ],
}
const expensiveDays = resolveAIPlan(expensivePlan, lowBudgetReq, 0, 3)
const fitted = fitToBudget(expensiveDays, lowBudgetReq, 0)
const itineraryH = finishItinerary(lowBudgetReq, 0, fitted)

check('the fitter actually ran on an AI-selected plan (swapped or removed something)', fitted.swapped + fitted.removed > 0)
check(
  'the finished itinerary reports a coherent budget status',
  itineraryH.budget.estimatedCost === itineraryH.estimatedCost.perPerson,
)

// ---------------------------------------------------------------- TEST I

heading('TEST I — no API key means no network call, and a clean failure')

const noKeyOutcome = await generateAIItinerary(tokyoRequest, { variant: 0 })
check('generateAIItinerary reports no_api_key', !noKeyOutcome.ok && noKeyOutcome.failure.reason === 'no_api_key')

const modifyOutcome = await modifyItinerary(
  finishItinerary(tokyoRequest, 0, { days: resolveAIPlan(goodPlanD, tokyoRequest, 0, 3), swapped: 0, removed: 0 }),
  'Make day 2 more relaxed.',
)
check('modifyItinerary also reports no_api_key (same underlying path)', !modifyOutcome.ok && modifyOutcome.failure.reason === 'no_api_key')

const blankInstruction = await modifyItinerary(
  finishItinerary(tokyoRequest, 0, { days: resolveAIPlan(goodPlanD, tokyoRequest, 0, 3), swapped: 0, removed: 0 }),
  '   ',
)
check(
  'modifyItinerary refuses a blank instruction before it would ever call the model',
  !blankInstruction.ok && blankInstruction.failure.reason === 'validation_failed',
)

// ---------------------------------------------------------------- TEST J

heading('TEST J — the server never trusts a client-shaped TripRequest')

const validBody = {
  destinationId: 'tokyo',
  startDate: '2026-09-14',
  endDate: '2026-09-20',
  travelers: { type: 'couple', adults: 2, children: 0 },
  travelStyle: 'balanced',
  interestIds: ['food', 'culture'],
  budget: 45000,
  accommodation: 'midrange',
  flexibleDates: false,
  variant: 0,
}
const parsedGood = parseTripRequest(validBody)
check('a well-formed body parses', parsedGood.ok)
check(
  'the destination is Voyage’s own object, not client-suppliable fields',
  parsedGood.ok && parsedGood.tripRequest.destination.verification.status === 'unknown',
)

check('an unknown destinationId is rejected', !parseTripRequest({ ...validBody, destinationId: 'narnia' }).ok)
check('a budget under the allowed floor is rejected', !parseTripRequest({ ...validBody, budget: 500 }).ok)
check('a budget over the allowed ceiling is rejected', !parseTripRequest({ ...validBody, budget: 5_000_000 }).ok)
check('zero adults is rejected', !parseTripRequest({ ...validBody, travelers: { type: 'solo', adults: 0, children: 0 } }).ok)
check('an unrecognised accommodation id is rejected', !parseTripRequest({ ...validBody, accommodation: 'palace' }).ok)

const unknownInterest = parseTripRequest({ ...validBody, interestIds: ['food', 'time-travel'] })
check(
  'an unrecognised interest id is silently dropped rather than erroring',
  unknownInterest.ok && unknownInterest.tripRequest.interests.length === 1,
)

check('a destination-less unsupported city (Lisbon) still parses — it fails later at isPlannable, not here', parseTripRequest({ ...validBody, destinationId: 'lisbon' }).ok)
check(
  'Lisbon has no catalogue to plan from',
  activitiesFor('lisbon').length === 0,
)

// ============================================================= PHASE 5
// Global destination expansion — the AI pipeline (candidatePool, prompt,
// validate, resolve) is already destination-agnostic (see the module doc
// comments in each of those files), so these tests exist to *prove* that
// generically-written code actually behaves correctly for real new
// destinations, not to add new branches to it. All mocked/deterministic —
// no live provider calls.
// =========================================================================

// ---------------------------------------------------------------- TEST K

heading('TEST K — candidate pool scoping holds for every newly catalogued destination')

for (const id of ['hanoi', 'ho-chi-minh-city', 'da-nang', 'singapore', 'bangkok', 'hong-kong']) {
  const req = request({ destinationId: id, interests: pick(['food', 'culture']) })
  const { candidates } = buildCandidatePool(req, 0)
  check(`${id}: every candidate belongs to ${id}`, candidates.every((c) => c.id.startsWith(`${id}-`)))
  check(`${id}: the pool is non-empty`, candidates.length > 0)
}

// ---------------------------------------------------------------- TEST L

heading('TEST L — cross-destination and fabricated ids are rejected for the new catalogue too')

{
  // Exactly the scenario from the Phase 5 spec: a Tokyo request fed a real
  // Seoul id alongside a real Tokyo id — the Seoul id must be the one
  // rejected, and specifically as wrong_destination, not unknown_id.
  const tripDaysL = 3
  const briefsL = buildDayBriefs(tokyoRequest, tripDaysL)
  const crossDestinationPlan: AIPlan = {
    days: [
      { day: 1, activityIds: ['tokyo-senso-ji', 'seoul-gyeongbokgung'] },
      { day: 2, activityIds: [] },
      { day: 3, activityIds: [] },
    ],
  }
  const crossResult = validateAIPlan(crossDestinationPlan, tokyoRequest, tripDaysL, briefsL)
  check(
    'a real Seoul id inside a Tokyo request fails with wrong_destination',
    !crossResult.ok && crossResult.issues.some((i) => i.code === 'wrong_destination'),
  )

  const fabricatedPlan: AIPlan = {
    days: [
      { day: 1, activityIds: ['fake-tokyo-attraction'] },
      { day: 2, activityIds: [] },
      { day: 3, activityIds: [] },
    ],
  }
  const fabricatedResult = validateAIPlan(fabricatedPlan, tokyoRequest, tripDaysL, briefsL)
  check(
    'a fabricated id fails with unknown_id, and never reaches the scheduler',
    !fabricatedResult.ok && fabricatedResult.issues.some((i) => i.code === 'unknown_id'),
  )

  // The same check, from the other direction: a real Hanoi id inside a
  // Singapore request.
  const singaporeRequest = request({ destinationId: 'singapore', interests: pick(['culture']) })
  const briefsSg = buildDayBriefs(singaporeRequest, 3)
  const hanoiIdInSingapore: AIPlan = {
    days: [
      { day: 1, activityIds: ['singapore-gardens-by-the-bay', 'hanoi-hoan-kiem-walk'] },
      { day: 2, activityIds: [] },
      { day: 3, activityIds: [] },
    ],
  }
  const crossResult2 = validateAIPlan(hanoiIdInSingapore, singaporeRequest, 3, briefsSg)
  check(
    'a real Hanoi id inside a Singapore request fails with wrong_destination',
    !crossResult2.ok && crossResult2.issues.some((i) => i.code === 'wrong_destination'),
  )
}

// ---------------------------------------------------------------- TEST M

heading('TEST M — resolution, scheduling, and budget fitting are reused unchanged for a new destination (Hanoi)')

{
  const hanoiRequest = request({ destinationId: 'hanoi', budget: 15000, interests: pick(['food', 'culture']) })
  const hanoiPlan: AIPlan = {
    days: [
      { day: 1, activityIds: ['hanoi-egg-coffee'] },
      { day: 2, activityIds: ['hanoi-hoan-kiem-walk', 'hanoi-temple-of-literature', 'hanoi-bun-cha-lunch'] },
      { day: 3, activityIds: [] },
    ],
  }
  const validation = validateAIPlan(hanoiPlan, hanoiRequest, 3, buildDayBriefs(hanoiRequest, 3))
  check('a hand-built Hanoi plan validates', validation.ok)

  const resolved = resolveAIPlan(hanoiPlan, hanoiRequest, 0, 3)
  check('resolveAIPlan schedules through the real scheduler (arrival fixture present)', resolved[0].activities[0]?.fixed === true)
  check(
    'day 2 contains the ids that were chosen for it',
    ['hanoi-hoan-kiem-walk', 'hanoi-temple-of-literature', 'hanoi-bun-cha-lunch'].every((id) =>
      resolved[1].activities.some((a) => a.templateId === id),
    ),
  )

  const fitted = fitToBudget(resolved, hanoiRequest, 0)
  const itineraryM = finishItinerary(hanoiRequest, 0, fitted)
  check(
    'the same budget fitter produced a coherent budget status for Hanoi',
    itineraryM.budget.estimatedCost === itineraryM.estimatedCost.perPerson,
  )
}

// ---------------------------------------------------------------- TEST N

heading('TEST N — deterministic fallback produces a real, usable itinerary for every newly catalogued destination')

for (const id of [
  'osaka', 'kyoto', 'busan', 'jeju', 'hong-kong', 'hanoi', 'ho-chi-minh-city',
  'da-nang', 'singapore', 'macau', 'bangkok', 'phuket', 'chiang-mai',
  'taipei', 'kuala-lumpur',
]) {
  const req = request({ destinationId: id, interests: pick(['food', 'culture']) })
  const itinerary = generateItinerary(req)
  check(`${id}: the deterministic engine produces real days`, itinerary.days.length > 0)
  check(`${id}: the deterministic engine produces a real cost estimate`, itinerary.estimatedCost.total > 0)
}

// ---------------------------------------------------------------- TEST O

heading('TEST O — the budget fitter behaves sensibly across a cheap and an expensive new destination')

{
  // Hanoi's costIndex (0.35) is Voyage's cheapest; Singapore's (1.1) is one
  // of its most expensive. Both must still resolve to a real, honestly
  // reported budget outcome through the same fitter — no destination gets
  // special-cased.
  const tightBudgetHanoi = request({ destinationId: 'hanoi', budget: 8000, interests: pick(['food']) })
  const hanoiFallback = generateItinerary(tightBudgetHanoi)
  check('a tight Hanoi budget still produces a real itinerary', hanoiFallback.days.length > 0)
  check('a tight Hanoi budget reports a coherent status either way', ['within_budget', 'over_budget'].includes(hanoiFallback.budget.status))

  const generousBudgetSingapore = request({ destinationId: 'singapore', budget: 120000, interests: pick(['food', 'culture']) })
  const singaporeFallback = generateItinerary(generousBudgetSingapore)
  check('a generous Singapore budget lands within budget', singaporeFallback.budget.status === 'within_budget')
  check('a generous Singapore budget did not need to trade anything down', singaporeFallback.budget.swapped === 0 && singaporeFallback.budget.removed === 0)
}

// ---------------------------------------------------------------------- done

heading(`${checks - failures}/${checks} checks passed`)
if (failures > 0) {
  console.log(`${failures} FAILED`)
  process.exit(1)
}
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})

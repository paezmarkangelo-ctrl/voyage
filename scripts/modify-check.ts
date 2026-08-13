/**
 * Tests for Phase 4's conversational editing path — the modification
 * contract, the hard validation gate, and applying a plan through the real
 * engine.
 *
 *   npm run check:modify
 *
 * Same discipline as `ai-check.ts`: `GEMINI_API_KEY` is deliberately unset
 * for this whole run, so nothing here makes a network call. `validateModificationPlan`
 * and `applyModification` are exercised directly against hand-built plans —
 * the same shape a real, schema-constrained Gemini response takes once
 * parsed — and `modifyItinerary`'s own no-key path is exercised for real,
 * proving the "no partial modification, no retry loop" guarantee structurally
 * rather than by mocking a 429. A live 429 was already investigated by hand
 * against the real API in Phase 3.1 (see the running dev server's logs); the
 * end-to-end conversational flow, including a real Gemini call, is exercised
 * in `flow-check.mjs`, which — like its existing Regenerate step — needs a
 * live key and a browser, neither of which belongs in this no-network suite.
 *
 * `AI_PROVIDER_ORDER` is pinned to `gemini` alone (Phase 4.1) so the router
 * never checks the OpenAI OAuth provider here — its `isAvailable()` reads
 * real local filesystem state, and this suite must never risk a live call
 * against whatever credentials happen to be sitting on the dev machine.
 */
delete process.env.GEMINI_API_KEY
process.env.AI_PROVIDER_ORDER = 'gemini'

import { destinations } from '../lib/data/destinations'
import { interests } from '../lib/data/preferences'
import { getTemplate } from '../lib/data/activities'
import { absoluteStart, addActivity, fromClock, generateItinerary, removeActivity } from '../lib/itinerary'
import { buildCandidatePool, type Candidate } from '../lib/ai/candidatePool'
import { validateModificationPlan } from '../lib/ai/validateModificationPlan'
import { applyModification } from '../lib/ai/applyModification'
import { buildConfirmationSummary } from '../lib/ai/buildConfirmationSummary'
import { modifyItinerary } from '../lib/ai/modifyItinerary'
import type { ModificationPlan } from '../lib/ai/modifyTypes'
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

function pick(ids: string[]) {
  return interests.filter((i) => ids.includes(i.id))
}

function request(overrides: Partial<TripRequest> & { destinationId: string }): TripRequest {
  const destination = destinations.find((d) => d.id === overrides.destinationId)!
  const { destinationId, ...rest } = overrides
  return {
    destination,
    startDate: '2026-09-14',
    endDate: '2026-09-18',
    travelers: { type: 'couple', adults: 2, children: 0 },
    travelStyle: 'balanced',
    interests: [],
    budget: 45000,
    accommodation: 'midrange',
    flexibleDates: false,
    ...rest,
  }
}

function nonFixedIds(itinerary: Itinerary, day: number): string[] {
  return (
    itinerary.days
      .find((d) => d.day === day)
      ?.activities.filter((a) => !a.fixed && a.templateId)
      .map((a) => a.templateId as string) ?? []
  )
}

function usedTemplateIds(itinerary: Itinerary): Set<string> {
  return new Set(
    itinerary.days
      .flatMap((d) => d.activities)
      .filter((a) => !a.fixed && a.templateId)
      .map((a) => a.templateId as string),
  )
}

/**
 * Whether a candidate actually fits somewhere is a scheduling fact, not
 * something worth guessing at in a test — a day can look "light" by count and
 * still have no room left once buffers, meal windows, and (for departure
 * days) the checkout deadline are accounted for. Searching mirrors what
 * `applyModification.ts` itself now verifies after every `add_activity`.
 */
function findFittingSlot(
  itinerary: Itinerary,
  candidates: Candidate[],
  days: number[],
): { day: number; candidate: Candidate } | null {
  const shortestFirst = [...candidates].sort((a, b) => a.durationMinutes - b.durationMinutes)
  for (const day of days) {
    for (const candidate of shortestFirst) {
      const result = addActivity(itinerary, day, candidate.id)
      const landed = result.days
        .find((d) => d.day === day)
        ?.activities.some((a) => a.templateId === candidate.id)
      if (landed) return { day, candidate }
    }
  }
  return null
}

/**
 * A day generated at pace already uses close to its own time budget — real
 * gateway times leave arrival/departure days especially tight — so "add
 * something" on an as-generated day often has nowhere to go without first
 * freeing time, exactly as the system prompt tells the model to prefer
 * ("replace lower-priority activities where necessary"). This mirrors that
 * for the fixture: drop the day's earliest non-meal activities first — most
 * of the catalogue's less-common candidates skew towards a morning bestTime,
 * so freeing the start of the day (rather than the end) gives them an actual
 * window to land in, not just raw minutes.
 */
function makeRoom(itinerary: Itinerary, day: number, count: number): Itinerary {
  let current = itinerary
  for (let i = 0; i < count; i++) {
    const ids = nonFixedIds(current, day)
    if (ids.length === 0) break
    current = removeActivity(current, day, current.days.find((d) => d.day === day)!.activities.find((a) => a.templateId === ids[0])!.id)
  }
  return current
}

function chronological(itinerary: Itinerary): boolean {
  return itinerary.days.every((day) =>
    day.activities.every((a, i) => {
      if (i === 0) return true
      const prev = day.activities[i - 1]
      // Absolute, `dayOffset`-aware comparison — a raw `fromClock` compare of
      // wrapped clock strings would misjudge a pair either side of midnight.
      return absoluteStart(prev) + prev.duration <= absoluteStart(a)
    }),
  )
}

async function main() {
// ---------------------------------------------------------------- fixture

// Deliberately interests: culture only, not food — Tokyo's non-meal food
// catalogue is small, and TEST 2 needs genuine headroom to demonstrate "add
// more food" as an actual addition rather than a slot already spoken for.
const tripRequest = request({
  destinationId: 'tokyo',
  interests: pick(['culture']),
  budget: 45000,
})
const base = generateItinerary(tripRequest, { variant: 0 })
const baseSnapshot = JSON.stringify(base)

check('fixture trip has 5 days (day 1 arrival, day 5 departure, 2-4 normal)', base.days.length === 5)

const { candidates } = buildCandidatePool(tripRequest, 0)
const used0 = usedTemplateIds(base)
const fresh: Candidate[] = candidates.filter((c) => !used0.has(c.id))
check('the candidate pool has unused ids to add from', fresh.length > 5)

// ---------------------------------------------------------------- TEST 1

heading('TEST 1 — relax a day')

const day3Ids = nonFixedIds(base, 3)
check('day 3 has activities to relax', day3Ids.length > 0)

const relaxPlan: ModificationPlan = {
  scope: { days: [3] },
  operations: [{ type: 'remove_activity', day: 3, activityId: day3Ids[day3Ids.length - 1] }],
}
const relaxValidation = validateModificationPlan(relaxPlan, base)
check('relax plan validates', relaxValidation.ok, !relaxValidation.ok ? relaxValidation.issues.map((i) => i.message).join(' ') : '')

const relaxApplied = applyModification(base, relaxPlan)
check('relax plan applies', relaxApplied.ok)
if (relaxApplied.ok) {
  check('day 3 has one fewer activity', nonFixedIds(relaxApplied.itinerary, 3).length === day3Ids.length - 1)
  const untouched = [1, 2, 4, 5]
  check(
    'unaffected days are byte-identical to the original',
    untouched.every(
      (d) =>
        JSON.stringify(base.days.find((x) => x.day === d)) ===
        JSON.stringify(relaxApplied.itinerary.days.find((x) => x.day === d)),
    ),
  )
  check('the schedule remains chronologically valid', chronological(relaxApplied.itinerary))
}

// ---------------------------------------------------------------- TEST 2

heading('TEST 2 — add more food')

// A day generated at pace is already close to full (see `makeRoom`), so a
// realistic "add more food" plan — same as the system prompt tells the model
// to prefer — drops a lower-priority activity to make room and adds a food
// one in its place. Day 3 is a real, guaranteed-normal day for this fixture.
const roomy = makeRoom(base, 3, 2)
const dropped = nonFixedIds(base, 3).filter((id) => !nonFixedIds(roomy, 3).includes(id))
const usedAfterRoom = usedTemplateIds(roomy)
const foodOptions = candidates.filter(
  (c) => !c.mealSlot && c.interests.includes('food') && !usedAfterRoom.has(c.id),
)
const foodSlot = findFittingSlot(roomy, foodOptions, [3])
check('once room is freed, a food experience fits on day 3', Boolean(foodSlot))

if (foodSlot) {
  const foodCandidate = foodSlot.candidate
  const droppedIds = nonFixedIds(base, 3).filter((id) => !nonFixedIds(roomy, 3).includes(id))
  const foodCountBefore = roomy.days
    .flatMap((d) => d.activities)
    .filter((a) => !a.fixed && a.templateId && getTemplate(a.templateId)?.interests.includes('food')).length

  const foodPlan: ModificationPlan = {
    scope: { days: [3] },
    operations: [
      ...droppedIds.map((id): ModificationPlan['operations'][number] => ({ type: 'remove_activity', day: 3, activityId: id })),
      { type: 'add_activity', day: 3, activityId: foodCandidate.id },
    ],
  }
  check('add-food plan validates', validateModificationPlan(foodPlan, base).ok)
  const foodApplied = applyModification(base, foodPlan)
  check('add-food plan applies', foodApplied.ok)
  if (foodApplied.ok) {
    const foodCountAfter = foodApplied.itinerary.days
      .flatMap((d) => d.activities)
      .filter((a) => !a.fixed && a.templateId && getTemplate(a.templateId)?.interests.includes('food')).length
    check('food representation increased', foodCountAfter > foodCountBefore)
    check(
      "the chosen interest ('culture') is still represented",
      foodApplied.itinerary.days
        .flatMap((d) => d.activities)
        .some((a) => !a.fixed && a.templateId && getTemplate(a.templateId)?.interests.includes('culture')),
    )
    // Meals may legitimately repeat across a week (see validateAIPlan's own
    // duplicate rule) — only headline, non-meal activities need to be unique.
    const majorIds = foodApplied.itinerary.days
      .flatMap((d) => nonFixedIds(foodApplied.itinerary, d.day))
      .filter((id) => !getTemplate(id)?.mealSlot)
    check('no duplicate non-meal activity ids anywhere in the trip', new Set(majorIds).size === majorIds.length)
    const untouched = [1, 2, 4, 5]
    check(
      'unaffected days remain untouched',
      untouched.every(
        (d) =>
          JSON.stringify(base.days.find((x) => x.day === d)) ===
          JSON.stringify(foodApplied.itinerary.days.find((x) => x.day === d)),
      ),
    )
  }
}

// ---------------------------------------------------------------- TEST 3

heading('TEST 3 — remove the most expensive activity')

let costliest: { day: number; id: string; cost: number } | null = null
for (const day of base.days) {
  for (const a of day.activities) {
    if (a.fixed || !a.templateId) continue
    if (!costliest || a.estimatedCost > costliest.cost) {
      costliest = { day: day.day, id: a.templateId, cost: a.estimatedCost }
    }
  }
}
check('a costliest activity was found', costliest !== null)

if (costliest) {
  const removePlan: ModificationPlan = {
    scope: { days: [costliest.day] },
    operations: [{ type: 'remove_activity', day: costliest.day, activityId: costliest.id }],
  }
  check('remove-expensive plan validates', validateModificationPlan(removePlan, base).ok)
  const removed = applyModification(base, removePlan)
  check('remove-expensive plan applies', removed.ok)
  if (removed.ok) {
    check('the requested activity is gone', !nonFixedIds(removed.itinerary, costliest.day).includes(costliest.id))
    check(
      'the budget recalculated to a lower total',
      removed.itinerary.estimatedCost.total < base.estimatedCost.total,
    )
  }
}

// ---------------------------------------------------------------- TEST 4

heading('TEST 4 — keep the trip under a new budget')

const newBudget = 32500
check('the new budget is below the fixture budget', newBudget < tripRequest.budget)

const budgetPlan: ModificationPlan = { operations: [], constraints: { budget: newBudget } }
check('budget plan validates', validateModificationPlan(budgetPlan, base).ok)
const budgeted = applyModification(base, budgetPlan)
check('budget plan applies', budgeted.ok)
if (budgeted.ok) {
  check('the request budget actually changed', budgeted.itinerary.request.budget === newBudget)
  check('the reported status targets the new budget', budgeted.itinerary.budget.targetBudget === newBudget)
  check(
    'the real fitToBudget ran (status reflects the new target honestly)',
    budgeted.itinerary.budget.status === 'within_budget' || budgeted.itinerary.budget.status === 'over_budget',
  )
}

// ---------------------------------------------------------------- TEST 5

heading('TEST 5 — nothing before 10 AM')

const timePlan: ModificationPlan = { scope: { days: [3] }, operations: [], constraints: { notBeforeClock: '10:00' } }
check('time-constraint plan validates', validateModificationPlan(timePlan, base).ok)
const timed = applyModification(base, timePlan)
check('time-constraint plan applies', timed.ok)
if (timed.ok) {
  const day3 = timed.itinerary.days.find((d) => d.day === 3)!
  check(
    'no activity on day 3 starts before 10:00',
    day3.activities.every((a) => fromClock(a.time) >= fromClock('10:00')),
  )
  const untouched = [1, 2, 4, 5]
  check(
    'days outside the scope are untouched',
    untouched.every(
      (d) =>
        JSON.stringify(base.days.find((x) => x.day === d)) ===
        JSON.stringify(timed.itinerary.days.find((x) => x.day === d)),
    ),
  )
}

// ---------------------------------------------------------------- TEST 6

heading('TEST 6 — replace an activity with something from the catalogue')

const cultureOptions = candidates.filter((c) => c.category === 'Culture' && !c.mealSlot && !usedAfterRoom.has(c.id))
const cultureSlot = findFittingSlot(roomy, cultureOptions, [3])
const cultureCandidate = cultureSlot?.candidate
const outdoorCandidate = candidates.find(
  (c) => c.category === 'Nature' && !c.mealSlot && !usedAfterRoom.has(c.id) && c.id !== cultureCandidate?.id,
)
check('a culture candidate and a distinct outdoor candidate both exist', Boolean(cultureCandidate && outdoorCandidate))

if (cultureCandidate && outdoorCandidate) {
  const setupPlan: ModificationPlan = {
    scope: { days: [3] },
    operations: [
      ...dropped.map((id): ModificationPlan['operations'][number] => ({ type: 'remove_activity', day: 3, activityId: id })),
      { type: 'add_activity', day: 3, activityId: cultureCandidate.id },
    ],
  }
  const setup = applyModification(base, setupPlan)
  check('setup: the culture activity was added to day 3', setup.ok && nonFixedIds(setup.ok ? setup.itinerary : base, 3).includes(cultureCandidate.id))

  if (setup.ok) {
    const replacePlan: ModificationPlan = {
      scope: { days: [3] },
      operations: [
        { type: 'replace_activity', day: 3, removeActivityId: cultureCandidate.id, addActivityId: outdoorCandidate.id },
      ],
    }
    check('replace plan validates', validateModificationPlan(replacePlan, setup.itinerary).ok)
    const replaced = applyModification(setup.itinerary, replacePlan)
    check('replace plan applies', replaced.ok)
    if (replaced.ok) {
      const day2Ids = nonFixedIds(replaced.itinerary, 3)
      check('the original activity is gone', !day2Ids.includes(cultureCandidate.id))
      check('the outdoor activity is present', day2Ids.includes(outdoorCandidate.id))
      check(
        'the added activity resolves to the real catalogue record, not an invented one',
        getTemplate(outdoorCandidate.id)?.name === outdoorCandidate.name,
      )
    }
  }
}

// ---------------------------------------------------------------- TEST 7

heading('TEST 7 — an impossible modification leaves the itinerary unchanged')

const impossiblePlan = { operations: [{ type: 'remove_activity', day: 2, activityId: 'tokyo-does-not-exist' }] }
const impossibleValidation = validateModificationPlan(impossiblePlan, base)
check(
  'a plan referencing an id that does not exist fails validation with unknown_id',
  !impossibleValidation.ok && impossibleValidation.issues.some((i) => i.code === 'unknown_id'),
)
check('nothing was applied — the fixture itinerary is byte-identical to before', JSON.stringify(base) === baseSnapshot)

const unsupportedPlan = {
  operations: [],
  unsupported: 'Voyage has no data for a restaurant by that name, so it cannot add it.',
}
check(
  'a plan that declines the request (unsupported) validates cleanly rather than failing shape checks',
  validateModificationPlan(unsupportedPlan, base).ok,
)

// ---------------------------------------------------------------- TEST 8 & 9

heading('TEST 8 & 9 — AI unavailable (no key / a request-level failure like 429): no partial modification, no retry loop')

const modifyOutcome = await modifyItinerary(base, 'Add more food experiences.')
check('modifyItinerary reports no_api_key', !modifyOutcome.ok && modifyOutcome.failure.reason === 'no_api_key')
check(
  'the fixture itinerary is still byte-identical — no partial modification occurred',
  JSON.stringify(base) === baseSnapshot,
)
// `no_api_key` and a request-level provider error (a 429, a timeout) share the
// exact same short-circuit in modifyItinerary.ts: both `return` immediately
// from inside the attempt loop rather than `continue`-ing it, so there is no
// path from either condition into a retry. That structural guarantee is what
// this test actually proves; a real 429 needs a live key to trigger for real,
// which is exactly what flow-check.mjs's live Regenerate/Modify steps do.
check(
  'a blank instruction is refused before any network call could happen',
  (await modifyItinerary(base, '   ')).ok === false,
)

// ---------------------------------------------------------------- TEST 10

heading('TEST 10 — persistence after refresh')
console.log('  (covered by flow-check.mjs — sessionStorage / browser persistence is not this suite’s concern)')

// ================================================================= PHASE 5
// Global destination expansion — `applyModification`/`validateModificationPlan`
// are already destination-agnostic (they work entirely off the `Itinerary`
// and `ModificationPlan` they're handed), so this proves that generic
// machinery actually holds for a brand-new destination's own catalogue, not
// just Tokyo's.
// ============================================================================

heading('TEST 11 — the modification machinery generalizes across newly catalogued destinations (Singapore, Hanoi, Seoul, Bangkok)')

for (const destinationId of ['singapore', 'hanoi', 'seoul', 'bangkok']) {
  const dRequest = request({ destinationId, interests: pick(['culture']), budget: 45000 })
  const dBase = generateItinerary(dRequest, { variant: 0 })
  check(`${destinationId}: a fixture trip has real days`, dBase.days.length > 0)

  const day = dBase.days.find((d) => nonFixedIds(dBase, d.day).length > 0)?.day
  check(`${destinationId}: the fixture has at least one day with a removable activity`, day !== undefined)

  if (day !== undefined) {
    const dayIds = nonFixedIds(dBase, day)
    const relaxPlan: ModificationPlan = {
      scope: { days: [day] },
      operations: [{ type: 'remove_activity', day, activityId: dayIds[dayIds.length - 1] }],
    }
    const validation = validateModificationPlan(relaxPlan, dBase)
    check(`${destinationId}: a real-id removal plan validates against its own catalogue`, validation.ok)

    const applied = applyModification(dBase, relaxPlan)
    check(`${destinationId}: the plan applies through the same applyModification used for every destination`, applied.ok)
    if (applied.ok) {
      check(`${destinationId}: the targeted day has one fewer activity`, nonFixedIds(applied.itinerary, day).length === dayIds.length - 1)
      check(`${destinationId}: the schedule remains chronologically valid`, chronological(applied.itinerary))
    }

    // The same cross-destination guarantee validateAIPlan enforces for
    // generation: a real id from a *different* destination's catalogue must
    // never be accepted into this one's modification. tokyo-senso-ji is used
    // as the foreign id for every destination except Tokyo itself — no
    // catalogue in this loop is Tokyo, so this is always a genuine cross-city
    // reference.
    const crossDestPlan: ModificationPlan = {
      scope: { days: [day] },
      operations: [{ type: 'add_activity', day, activityId: 'tokyo-senso-ji' }],
    }
    const crossValidation = validateModificationPlan(crossDestPlan, dBase)
    check(`${destinationId}: a real Tokyo id is rejected from this destination's modification`, !crossValidation.ok)
  }
}

// ---------------------------------------------------------------- TEST 12

heading('TEST 12 — add, replace, and move operations all work against a newly catalogued destination (Bangkok)')

{
  const bkkRequest = request({ destinationId: 'bangkok', interests: pick(['food', 'culture']), budget: 45000 })
  const bkkBase = generateItinerary(bkkRequest, { variant: 0 })
  const { candidates: bkkCandidates } = buildCandidatePool(bkkRequest, 0)
  const usedBkk = usedTemplateIds(bkkBase)
  const freshBkk = bkkCandidates.filter((c) => !usedBkk.has(c.id) && !c.mealSlot)
  check('Bangkok has unused non-meal candidates to add/replace with', freshBkk.length > 1)

  const targetDay = bkkBase.days.find((d) => nonFixedIds(bkkBase, d.day).length > 0)!.day
  const existingId = nonFixedIds(bkkBase, targetDay)[0]

  // add_activity — exactly TEST 2's pattern: a day generated at pace is
  // already close to its own time budget (see makeRoom's own doc comment),
  // so "add something" needs room freed first, same as the system prompt
  // tells the model to prefer. findFittingSlot then confirms a real
  // day/candidate pair that actually schedules, rather than asserting
  // against an arbitrary pair that may legitimately have nowhere to land.
  const roomyBkk = makeRoom(bkkBase, targetDay, 2)
  const addSlot = findFittingSlot(roomyBkk, freshBkk, [targetDay])
  check('a fitting day/candidate pair exists for Bangkok once room is freed', addSlot !== null)
  if (addSlot) {
    const addDay = addSlot.day
    const addPlan: ModificationPlan = {
      scope: { days: [addDay] },
      operations: [{ type: 'add_activity', day: addDay, activityId: addSlot.candidate.id }],
    }
    const addValidation = validateModificationPlan(addPlan, roomyBkk)
    check('add_activity validates against the Bangkok catalogue', addValidation.ok)
    const addApplied = applyModification(roomyBkk, addPlan)
    check(
      'add_activity applies and increases the day count by one',
      addApplied.ok && nonFixedIds(addApplied.itinerary, addDay).length === nonFixedIds(roomyBkk, addDay).length + 1,
    )
  }

  // replace_activity
  const replacePlan: ModificationPlan = {
    scope: { days: [targetDay] },
    operations: [{ type: 'replace_activity', day: targetDay, removeActivityId: existingId, addActivityId: freshBkk[1].id }],
  }
  const replaceValidation = validateModificationPlan(replacePlan, bkkBase)
  check('replace_activity validates against the Bangkok catalogue', replaceValidation.ok)
  const replaceApplied = applyModification(bkkBase, replacePlan)
  check(
    'replace_activity swaps one id for the other without changing the day count',
    replaceApplied.ok &&
      nonFixedIds(replaceApplied.itinerary, targetDay).includes(freshBkk[1].id) &&
      !nonFixedIds(replaceApplied.itinerary, targetDay).includes(existingId) &&
      nonFixedIds(replaceApplied.itinerary, targetDay).length === nonFixedIds(bkkBase, targetDay).length,
  )

  // move_activity — to a different day that doesn't already have it
  const otherDay = bkkBase.days.find((d) => d.day !== targetDay && !nonFixedIds(bkkBase, d.day).includes(existingId))?.day
  check('Bangkok fixture has a second day to move an activity to', otherDay !== undefined)
  if (otherDay !== undefined) {
    const movePlan: ModificationPlan = {
      scope: { days: [targetDay, otherDay] },
      operations: [{ type: 'move_activity', activityId: existingId, fromDay: targetDay, toDay: otherDay }],
    }
    const moveValidation = validateModificationPlan(movePlan, bkkBase)
    check('move_activity validates against the Bangkok catalogue', moveValidation.ok)
    const moveApplied = applyModification(bkkBase, movePlan)
    check(
      'move_activity relocates the id from one day to the other',
      moveApplied.ok &&
        !nonFixedIds(moveApplied.itinerary, targetDay).includes(existingId) &&
        nonFixedIds(moveApplied.itinerary, otherDay).includes(existingId),
    )
    if (moveApplied.ok) check('the schedule remains chronologically valid after the move', chronological(moveApplied.itinerary))
  }
}

// --------------------------------------------------------- DATA INTEGRITY

heading('DATA INTEGRITY — a forged operation cannot create or reference a fabricated activity')

const forged = {
  operations: [
    {
      type: 'add_activity',
      day: 2,
      activityId: 'fake-restaurant',
      // Fields no schema asked for — a stand-in for a model trying to smuggle
      // a fabricated fact past the tool call.
      name: 'Amazing Fake Restaurant',
      rating: 5,
      price: 100,
      sourceUrl: 'https://example.com/not-real',
    },
  ],
}
const forgedValidation = validateModificationPlan(forged, base)
check(
  'a plan referencing a fabricated id is rejected with unknown_id',
  !forgedValidation.ok && forgedValidation.issues.some((i) => i.code === 'unknown_id'),
)

const takenIds = new Set([cultureCandidate?.id, outdoorCandidate?.id, ...dropped].filter(Boolean))
const decoratedOptions = candidates.filter((c) => !c.mealSlot && !usedAfterRoom.has(c.id) && !takenIds.has(c.id))
const decoratedSlot = findFittingSlot(roomy, decoratedOptions, [3])
const decoratedCandidate = decoratedSlot?.candidate
if (decoratedCandidate) {
  const decorated = {
    scope: { days: [3] },
    operations: [
      ...dropped.map((id) => ({ type: 'remove_activity', day: 3, activityId: id })),
      {
        type: 'add_activity',
        day: 3,
        activityId: decoratedCandidate.id,
        name: 'A Completely Invented Description',
        rating: 5,
        sourceUrl: 'https://example.com/not-real',
      },
    ],
  }
  const decoratedValidation = validateModificationPlan(decorated, base)
  check('a legitimate id survives validation even with decorative forged fields attached', decoratedValidation.ok)
  const decoratedApplied = applyModification(base, decorated as unknown as ModificationPlan)
  check('applying it resolves the activity from the real catalogue template', decoratedApplied.ok)
  if (decoratedApplied.ok) {
    const added = decoratedApplied.itinerary.days
      .find((d) => d.day === 3)!
      .activities.find((a) => a.templateId === decoratedCandidate.id)
    check(
      "the resolved activity's title is the catalogue's real name, not the forged one",
      added?.title === decoratedCandidate.name && added?.title !== 'A Completely Invented Description',
    )
    check('the resolved activity carries no fabricated rating', added?.rating === getTemplate(decoratedCandidate.id)?.rating)
  }
}

// ------------------------------------------------------- validator unit tests

heading('VALIDATOR — malformed and structurally-invalid plans are rejected')

check('missing "operations" array fails', !validateModificationPlan({ foo: 'bar' }, base).ok)
check('an unknown operation type fails', !validateModificationPlan({ operations: [{ type: 'delete_everything', day: 1 }] }, base).ok)
check(
  'a day number outside the trip length fails with day_out_of_range',
  (() => {
    const v = validateModificationPlan({ operations: [{ type: 'remove_activity', day: 99, activityId: day3Ids[0] }] }, base)
    return !v.ok && v.issues.some((i) => i.code === 'day_out_of_range')
  })(),
)
check(
  'an operation outside a declared scope fails with scope_mismatch',
  (() => {
    const v = validateModificationPlan(
      { scope: { days: [2] }, operations: [{ type: 'remove_activity', day: 3, activityId: day3Ids[0] }] },
      base,
    )
    return !v.ok && v.issues.some((i) => i.code === 'scope_mismatch')
  })(),
)
check(
  'removing an id that is not actually on that day fails with activity_not_found',
  (() => {
    const v = validateModificationPlan({ operations: [{ type: 'remove_activity', day: 3, activityId: fresh[0].id }] }, base)
    return !v.ok && v.issues.some((i) => i.code === 'activity_not_found')
  })(),
)
check(
  'adding an id already used elsewhere in the trip fails with duplicate_activity',
  (() => {
    const nonMealId = day3Ids.find((id) => !getTemplate(id)?.mealSlot)
    if (!nonMealId) return false
    const v = validateModificationPlan({ operations: [{ type: 'add_activity', day: 2, activityId: nonMealId }] }, base)
    return !v.ok && v.issues.some((i) => i.code === 'duplicate_activity')
  })(),
)
check(
  'a malformed clock string fails with bad_constraint',
  (() => {
    const v = validateModificationPlan({ operations: [], constraints: { notBeforeClock: '25:99' } }, base)
    return !v.ok && v.issues.some((i) => i.code === 'bad_constraint')
  })(),
)
check(
  'a budget outside the allowed range fails with bad_constraint',
  (() => {
    const v = validateModificationPlan({ operations: [], constraints: { budget: 1 } }, base)
    return !v.ok && v.issues.some((i) => i.code === 'bad_constraint')
  })(),
)
check(
  'an empty plan (nothing to change) fails with empty_plan',
  (() => {
    const v = validateModificationPlan({ operations: [] }, base)
    return !v.ok && v.issues.some((i) => i.code === 'empty_plan')
  })(),
)

// ----------------------------------------------------------- confirmation copy

heading('CONFIRMATION — summaries are grounded in the real diff, never fabricated')

if (relaxApplied.ok) {
  const removedTemplate = getTemplate(day3Ids[day3Ids.length - 1])
  const summary = buildConfirmationSummary(base, relaxApplied.itinerary, relaxPlan, [3])
  check('the summary is a real sentence', summary.length > 0 && summary.endsWith('.'))
  check(
    'the summary names the actual activity that was removed, not a placeholder',
    Boolean(removedTemplate) && summary.includes(removedTemplate!.name),
  )
}
if (budgeted.ok) {
  const summary = buildConfirmationSummary(base, budgeted.itinerary, budgetPlan, [])
  check('a budget-change summary states the new budget figure', summary.includes(newBudget.toLocaleString('en-PH')))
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

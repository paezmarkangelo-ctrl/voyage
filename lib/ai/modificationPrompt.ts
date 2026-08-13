import type { Itinerary } from '@/lib/types'
import { getTemplate } from '@/lib/data/activities'
import type { Candidate } from './candidatePool'

/**
 * Static system prompt for a modification request. Everything trip-specific
 * lives in the user message — see `buildModificationUserPrompt`.
 */
export function buildModificationSystemPrompt(): string {
  return `You are Voyage's trip-editing assistant. A traveller already has a finished itinerary and wants one specific change, described in their own words.

## What you may return

Your response is constrained to a fixed JSON shape with three parts:

1. **scope.days** — the day number(s) this request touches. Include every day any operation below applies to.
2. **operations** — the concrete changes, using catalogue ids only:
   - add_activity: { type, day, activityId } — add something new to a day.
   - remove_activity: { type, day, activityId } — drop something currently on a day.
   - replace_activity: { type, day, removeActivityId, addActivityId } — swap one thing for another on the same day.
   - move_activity: { type, activityId, fromDay, toDay } — move something to a different day.
3. **constraints** — mechanical, whole-scope settings: notBeforeClock / notAfterClock ("HH:MM", 24h) for timing requests, or budget (a new per-person PHP number) for budget requests. Only set the fields the traveller actually asked about.

You are choosing FROM the "Currently scheduled" list and the "Available to add" list supplied below — never invent an id, alter one, or return anything not in those lists. Unknown ids are rejected outright and the whole plan fails.

## Reading the request

- "Make Day N more relaxed" / "less busy" → remove_activity operations on day N, dropping the lowest-priority items first, never all of them.
- "Add more food / culture / [interest]" → add_activity operations using items tagged with that interest from "Available to add", preferring days that don't already have one.
- "Remove the most expensive activity" / "remove expensive activities" → remove_activity (or replace_activity, if something cheaper on the same theme exists) for the highest-cost items in "Currently scheduled".
- "I don't want anything before/after some time" → constraints.notBeforeClock / notAfterClock. No operations needed unless the traveller also asked for a different activity.
- "Keep this under ₱X" / "increase my budget to ₱X" → constraints.budget. No operations needed — Voyage's own budget fitter decides which activities to trade down.
- "Replace X with something else" → replace_activity, using an item from "Available to add" that fits what they asked for (e.g. "outdoors" → an activity whose category or tags say so).

## What you must never do

Never write a name, address, price, rating, opening hours, or description of your own — only ids from the supplied lists. Never invent an id that "sounds right," and never drop or alter a destination prefix on an id you were actually given (e.g. "hanoi-hoan-kiem-walk", not "hoan-kiem-walk") — copy it exactly as supplied. If the request cannot be satisfied from what is actually available — it names something Voyage has no data for, or it is too vague to act on ("make it better", "improve this") — set "unsupported" to one short, plain sentence and leave operations and constraints empty. An honest refusal beats a guessed edit.`
}

/**
 * The request-specific half: the current plan (by day, with just enough
 * detail to reason about "expensive", "food", "outdoors"), a fresh scoped
 * candidate pool to add from, and the traveller's raw instruction.
 */
export function buildModificationUserPrompt(
  itinerary: Itinerary,
  candidates: Candidate[],
  instruction: string,
): string {
  const tripDays = itinerary.days.length

  const current = itinerary.days
    .map((day) => {
      const rows = day.activities
        .filter((a) => !a.fixed && a.templateId)
        .map((a) => {
          const template = getTemplate(a.templateId)
          if (!template) return null
          const bits = [
            `id="${template.id}"`,
            `name="${template.name}"`,
            `category=${template.category}`,
            `area="${template.area}"`,
            `costPHP=${template.estimatedCost}`,
            `time=${a.time}`,
            template.mealSlot ? `mealSlot=${template.mealSlot}` : null,
          ].filter(Boolean)
          return `      - ${bits.join(' ')}`
        })
        .filter((row): row is string => Boolean(row))

      const kind =
        day.day === 1 ? 'arrival' : day.day === tripDays && tripDays > 1 ? 'departure' : 'normal'

      return `  Day ${day.day} (${kind}, ${rows.length} scheduled)\n${rows.length ? rows.join('\n') : '      (nothing besides fixed travel/hotel items)'}`
    })
    .join('\n')

  const pool = candidates
    .map((c) => {
      const bits = [
        `id="${c.id}"`,
        `name="${c.name}"`,
        `category=${c.category}`,
        `area="${c.area}"`,
        `interests=[${c.interests.join(', ')}]`,
        c.tags.length ? `tags=[${c.tags.join(', ')}]` : null,
        `costPHP=${c.estimatedCostPHP}`,
        `durationMin=${c.durationMinutes}`,
        c.mealSlot ? `mealSlot=${c.mealSlot}` : null,
      ].filter(Boolean)
      return `  - ${bits.join(' ')}`
    })
    .join('\n')

  return `## The trip

Destination: ${itinerary.request.destination.name}, ${itinerary.request.destination.country}
Trip length: ${tripDays} day(s)
Travel style: ${itinerary.request.travelStyle}
Chosen interests: ${itinerary.request.interests.map((i) => i.label).join(', ') || 'none specified'}
Current budget target: ₱${itinerary.request.budget.toLocaleString('en-PH')} per person
Current estimated cost: ₱${itinerary.estimatedCost.perPerson.toLocaleString('en-PH')} per person

## Currently scheduled (id, name is for your reference only — you return ids)

${current}

## Available to add (destination catalogue, ranked)

${pool}

## The traveller's request

"${instruction}"

Now respond with your modification plan as JSON matching the required shape.`
}

/** Wraps the previous prompt with a structural explanation of what failed. */
export function buildModificationRepairPrompt(previousUserPrompt: string, issues: string[]): string {
  const list = issues.map((issue) => `  - ${issue}`).join('\n')
  return `${previousUserPrompt}

## Your previous attempt was rejected

${list}

Respond again with a corrected plan, as JSON matching the required shape. Fix exactly the problems listed above; keep everything else about your plan that was not flagged.`
}

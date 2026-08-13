import type { ActivityTemplate, TimeOfDay, TripRequest } from '@/lib/types'
import { activitiesFor } from '@/lib/data/activities'
import { budgetTierFor, tierRank } from './pacing'
import { jitter } from './hash'

/**
 * Scores every activity in a destination against one traveller's request, so
 * the scheduler can work down a ranked list instead of guessing.
 *
 * The weights are deliberately blunt and readable — an interest match is worth
 * more than everything else combined, which is what makes two people planning
 * the same week get visibly different trips.
 */

export const WEIGHTS = {
  /** Per selected interest the activity directly satisfies. */
  interestMatch: 10,
  /** Per selected interest that only shows up in the activity's tags. */
  tagMatch: 5,
  /** Sits exactly at the traveller's spending level. */
  tierExact: 6,
  /** Cheaper than they budgeted for — always acceptable. */
  tierBelow: 2,
  /** Per tier above what they budgeted for. */
  tierAbovePenalty: -14,
  /** Free, when the traveller is watching every peso. */
  freeOnBudget: 5,
  /** Reputation, scaled from the 4.0–5.0 range the catalogue uses. */
  ratingMax: 8,
  /** Nothing the traveller asked for — keeps a broad trip from being empty. */
  unmatchedFloor: -6,
}

export type ScoredTemplate = {
  template: ActivityTemplate
  score: number
  /** How many of the traveller's chosen interests this satisfies outright. */
  matches: number
}

export function scoreTemplate(
  template: ActivityTemplate,
  request: TripRequest,
  variant = 0,
): ScoredTemplate {
  const chosen = new Set(request.interests.map((i) => i.id))
  const tier = budgetTierFor(request.budget)

  let score = 0

  const matches = template.interests.filter((id) => chosen.has(id)).length
  score += matches * WEIGHTS.interestMatch

  const tagHits = template.tags.filter((id) => chosen.has(id)).length
  score += tagHits * WEIGHTS.tagMatch

  if (matches === 0 && tagHits === 0) score += WEIGHTS.unmatchedFloor

  const delta = tierRank(template.tier) - tierRank(tier)
  if (delta === 0) score += WEIGHTS.tierExact
  else if (delta < 0) score += WEIGHTS.tierBelow
  else score += delta * WEIGHTS.tierAbovePenalty

  if (tier === 'budget' && template.estimatedCost === 0) score += WEIGHTS.freeOnBudget

  if (template.rating) {
    score += Math.max(0, (template.rating - 4) * 2) * WEIGHTS.ratingMax * 0.5
  }

  // Families skip the late-night material; a hike with a four-year-old is a
  // different kind of day than the catalogue copy implies.
  if (request.travelers.children > 0) {
    if (template.category === 'Nightlife') score -= 12
    if (template.durationMinutes > 300) score -= 6
  }

  return { template, score: round2(score), matches }
}

/**
 * All of a destination's activities, best first.
 *
 * Ties are broken by a stable hash of the id and the variant, so the ordering
 * is identical for identical inputs but "Regenerate" reshuffles activities the
 * generator considered equally good.
 */
export function rankActivities(
  request: TripRequest,
  variant = 0,
): ScoredTemplate[] {
  return activitiesFor(request.destination.id)
    .map((template) => scoreTemplate(template, request, variant))
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score
      const ja = jitter(a.template.id, variant)
      const jb = jitter(b.template.id, variant)
      if (ja !== jb) return ja - jb
      return a.template.id.localeCompare(b.template.id)
    })
}

export function suitsPeriod(template: ActivityTemplate, period: TimeOfDay) {
  return template.bestTime.length === 0 || template.bestTime.includes(period)
}

function round2(n: number) {
  return Math.round(n * 100) / 100
}

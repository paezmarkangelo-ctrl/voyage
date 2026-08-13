import type { ActivityTemplate, TripRequest } from '@/lib/types'
import { activitiesFor } from '@/lib/data/activities'
import { scoreTemplate } from '@/lib/itinerary/activityMatcher'

/**
 * What the model is shown for one catalogue entry — enough to plan with,
 * nothing that reads like a verified fact. No description, no rating, no
 * image, no address: those exist in the catalogue but the model never sees
 * them, so it cannot echo them back dressed up as its own knowledge.
 */
export type Candidate = {
  id: string
  name: string
  category: string
  area: string
  interests: string[]
  tags: string[]
  tier: string
  estimatedCostPHP: number
  durationMinutes: number
  bestTime: string[]
  mealSlot?: string
}

/**
 * Generous rather than exhaustive. Every destination in the current catalogue
 * has well under this many entries, so in practice the model sees the whole
 * destination — the cap exists so a future, much larger catalogue can't blow
 * out the prompt.
 */
const MAX_CANDIDATES = 90

/**
 * The destination-scoped shortlist the model plans from, ranked the same way
 * the deterministic engine ranks activities so the AI and the fallback are
 * reasoning from the same notion of "good fit" — just applying different
 * judgement on top of it.
 */
export function buildCandidatePool(
  request: TripRequest,
  variant: number,
): { candidates: Candidate[]; templates: Map<string, ActivityTemplate> } {
  const pool = activitiesFor(request.destination.id)

  const ranked = pool
    .map((template) => ({ template, scored: scoreTemplate(template, request, variant) }))
    .sort((a, b) => b.scored.score - a.scored.score || a.template.id.localeCompare(b.template.id))
    .slice(0, MAX_CANDIDATES)

  const templates = new Map(ranked.map(({ template }) => [template.id, template]))
  const candidates = ranked.map(({ template }) => toCandidate(template))

  return { candidates, templates }
}

function toCandidate(template: ActivityTemplate): Candidate {
  return {
    id: template.id,
    name: template.name,
    category: template.category,
    area: template.area,
    interests: template.interests,
    tags: template.tags,
    tier: template.tier,
    estimatedCostPHP: template.estimatedCost,
    durationMinutes: template.durationMinutes,
    bestTime: template.bestTime,
    mealSlot: template.mealSlot,
  }
}

import type {
  ActivityCategory,
  ActivityTemplate,
  CostTier,
  MealSlot,
  TimeOfDay,
  Verification,
} from '@/lib/types'
import { plate } from '@/lib/format'

/**
 * Shared building blocks for the per-city activity catalogue files in this
 * directory (`tokyo.ts`, `hanoi.ts`, ...), aggregated by `./index.ts`.
 *
 * ## Data integrity
 *
 * See `docs/DATA-INTEGRITY.md`. Unless a draft supplies its own sourced
 * `verification`, every record ships as `UNSOURCED` — `unknown` with its
 * money and travel figures marked `estimated`. That is the honest
 * description of most of this catalogue: a hand-written planning dataset,
 * not verified travel data. A minority of flagship, unambiguous landmarks
 * carry a genuinely sourced `verification` (an official tourism-board or
 * venue page actually fetched, with a real `sourceUrl`) — see the doc
 * comment at the top of each city file for which ones and why.
 *
 * Consequences, which `scripts/data-check.ts` enforces:
 *
 *  - **No ratings.** `make()` throws if a draft carries one without a verified
 *    source. There is no way to add a number to a star.
 *  - **No checkable claims in descriptions.** No founding dates, no counts, no
 *    measurements, no opening hours, no admission rules. Descriptions say what
 *    a place is like, not what can be looked up about it.
 *  - **No unverified named restaurants or bars.** Named civic institutions —
 *    museums, temples, parks, public markets — stay, because removing a real
 *    landmark would be over-correction. Commercial hospitality is where
 *    fabrication does the damage, so those entries name a dish and a real
 *    neighbourhood instead.
 *
 * `estimatedCost` is per person in PHP — the currency the budget slider uses.
 * `priceLabel` is the local-currency figure, and the UI always renders it as
 * an estimate.
 */

const CATEGORY_GLYPH: Record<ActivityCategory, string> = {
  Travel: '🚆',
  Food: '🍽️',
  Culture: '🏯',
  Nature: '🌿',
  Photography: '📸',
  Shopping: '🛍️',
  Nightlife: '🌃',
  Stay: '🏨',
}

const CATEGORY_TINT: Record<ActivityCategory, string> = {
  Travel: '#0c2129',
  Food: '#6b4a1d',
  Culture: '#7a5216',
  Nature: '#39705f',
  Photography: '#12333d',
  Shopping: '#2a3f4d',
  Nightlife: '#1d5a5f',
  Stay: '#173f49',
}

/**
 * What we can honestly say about a hand-written catalogue entry with no
 * established source. Costs and travel times are `estimated` because Voyage
 * worked them out — they are useful, and labelled as ours. Hours are
 * `unknown`, which is why the product never shows any.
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

export type Draft = {
  id: string
  name: string
  category: ActivityCategory
  area: string
  location?: string
  description: string
  /** Minutes. */
  duration: number
  /** Per person, PHP. */
  cost: number
  /** Local-currency label. */
  price: string
  when?: TimeOfDay[]
  interests: string[]
  tags?: string[]
  tier?: CostTier
  /** Typical minutes to reach it. */
  travel?: number
  meal?: MealSlot
  /** Only permitted alongside a verified, sourced `verification.fields.rating`. */
  rating?: number
  glyph?: string
  /** Override when a record actually gets sourced. Defaults to `UNSOURCED`. */
  verification?: Verification
}

export function make(destinationId: string, drafts: Draft[]): ActivityTemplate[] {
  return drafts.map((d) => {
    const verification = d.verification ?? UNSOURCED

    // A rating is only ever social proof. Without a named source behind it,
    // it is invented, and inventing it is the single worst thing this file
    // could do — so it fails the build rather than the review.
    if (d.rating !== undefined) {
      const sourced =
        verification.fields?.rating === 'verified' && Boolean(verification.sourceName)
      if (!sourced) {
        throw new Error(
          `${destinationId}-${d.id}: rating ${d.rating} has no verified source. ` +
            'Remove it or supply verification.fields.rating = "verified" with a sourceName.',
        )
      }
    }

    return {
      id: `${destinationId}-${d.id}`,
      name: d.name,
      destinationId,
      category: d.category,
      area: d.area,
      location: d.location ?? d.area,
      description: d.description,
      durationMinutes: d.duration,
      estimatedCost: d.cost,
      priceLabel: d.price,
      bestTime: d.when ?? [],
      interests: d.interests,
      tags: d.tags ?? [],
      tier: d.tier ?? 'comfort',
      travelMinutes: d.travel ?? 20,
      mealSlot: d.meal,
      rating: d.rating,
      glyph: d.glyph ?? CATEGORY_GLYPH[d.category],
      tint: CATEGORY_TINT[d.category],
      image: plate(640, 480, CATEGORY_TINT[d.category]),
      verification,
    }
  })
}

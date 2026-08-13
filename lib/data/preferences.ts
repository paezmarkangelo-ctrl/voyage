import type {
  AccommodationTier,
  BudgetPreset,
  Interest,
  TravelStyle,
  TravelerType,
} from '@/lib/types'

export const interests: Interest[] = [
  { id: 'food', label: 'Food', glyph: '🍜', effect: 'Meals get planned, not improvised.' },
  { id: 'culture', label: 'Culture', glyph: '🏯', effect: 'Temples, museums, and local rituals.' },
  { id: 'nature', label: 'Nature', glyph: '🌿', effect: 'Trails, gardens, and open water.' },
  { id: 'photography', label: 'Photography', glyph: '📸', effect: 'Days shaped around good light.' },
  { id: 'shopping', label: 'Shopping', glyph: '🛍️', effect: 'Markets and neighbourhood makers.' },
  { id: 'adventure', label: 'Adventure', glyph: '🎢', effect: 'One thing per trip you will retell.' },
  { id: 'beaches', label: 'Beaches', glyph: '🏖️', effect: 'Afternoons kept deliberately empty.' },
  { id: 'nightlife', label: 'Nightlife', glyph: '🌃', effect: 'Later starts, later finishes.' },
  { id: 'cafes', label: 'Cafés', glyph: '☕', effect: 'A slow stop between every two things.' },
  { id: 'history', label: 'History', glyph: '🏛️', effect: 'Context before the photograph.' },
]

export const travelerTypes: TravelerType[] = [
  { id: 'solo', label: 'Solo', description: 'Just you, and no one to negotiate with.', icon: 'user' },
  { id: 'couple', label: 'Couple', description: 'A trip for two.', icon: 'heart' },
  { id: 'friends', label: 'Friends', description: 'A group that wants to stay together.', icon: 'users' },
  { id: 'family', label: 'Family', description: 'Paced for the youngest traveller.', icon: 'home' },
]

export const travelStyles: TravelStyle[] = [
  {
    id: 'relaxed',
    label: 'Relaxed',
    description: 'Fewer activities, more time to explore.',
    perDay: '2–3 activities a day',
  },
  {
    id: 'balanced',
    label: 'Balanced',
    description: 'A comfortable mix of experiences and downtime.',
    perDay: '3–4 activities a day',
  },
  {
    id: 'packed',
    label: 'Packed',
    description: 'Make every day count.',
    perDay: '5–6 activities a day',
  },
]

/**
 * `baseNightly` is per room per night in PHP at a cost index of 1.0 (Tokyo).
 * The budget estimator scales it by the destination's index.
 */
export const accommodationTiers: AccommodationTier[] = [
  { id: 'budget', label: 'Budget', description: 'Hostels and guesthouses near transit.', nightly: '₱1,500–3,000 / night', baseNightly: 2200 },
  { id: 'midrange', label: 'Mid-range', description: 'Three-star hotels with room to spread out.', nightly: '₱3,000–7,000 / night', baseNightly: 5000 },
  { id: 'luxury', label: 'Luxury', description: 'Four and five-star, service included.', nightly: '₱10,000+ / night', baseNightly: 12000 },
  { id: 'boutique', label: 'Boutique', description: 'Small properties with a point of view.', nightly: '₱6,000–12,000 / night', baseNightly: 8500 },
]

export const budgetPresets: BudgetPreset[] = [
  { id: 'budget', label: 'Budget', amount: 28000, description: 'Street food, trains, shared rooms.' },
  { id: 'comfort', label: 'Comfort', amount: 45000, description: 'Private rooms, a few standout meals.' },
  { id: 'luxury', label: 'Luxury', amount: 85000, description: 'Design hotels and reserved tables.' },
]

export const BUDGET_MIN = 20000
export const BUDGET_MAX = 100000
export const BUDGET_STEP = 2500

/**
 * Daily food and local transport allowances per person in PHP, at cost index
 * 1.0. Keyed by the budget tier the generator derives from the slider.
 */
export const DAILY_FOOD = { budget: 1400, comfort: 2600, premium: 5200 }
export const DAILY_TRANSPORT = { budget: 450, comfort: 750, premium: 1600 }

/** Where the budget slider stops being one tier and becomes the next. */
export const BUDGET_TIER_BREAKS = { comfort: 34000, premium: 62000 }

/** Builder step definitions — the progress spine reads from this. */
export const builderSteps = [
  { id: 'destination', label: 'Destination' },
  { id: 'dates', label: 'Dates' },
  { id: 'travelers', label: 'Travelers' },
  { id: 'style', label: 'Style' },
  { id: 'interests', label: 'Interests' },
  { id: 'budget', label: 'Budget' },
] as const

export type BuilderStepId = (typeof builderSteps)[number]['id']

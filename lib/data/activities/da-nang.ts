import type { Verification } from '@/lib/types'
import { make } from './shared'

/**
 * The Marble Mountains are verified against Viet Nam National Authority of
 * Tourism's own site (fetched directly). Everything else in this file ships
 * unsourced, per `docs/DATA-INTEGRITY.md`.
 */
const MARBLE_MOUNTAINS_VERIFIED: Verification = {
  status: 'verified',
  sourceName: 'Viet Nam National Authority of Tourism (vietnam.travel)',
  sourceUrl: 'https://vietnam.travel/things-to-do/around-marble-mountains',
  verifiedAt: '2026-08-13',
  fields: {
    location: 'verified',
    description: 'estimated',
    cost: 'estimated',
    travelMinutes: 'estimated',
    hours: 'unknown',
  },
}

export const daNang = make('da-nang', [
  // Food
  { id: 'mi-quang-breakfast', name: 'Mì Quảng at a local room', category: 'Food', area: 'Han River', description: 'A shallow-broth noodle dish topped with herbs and a single rice cracker balanced on the rim of the bowl.', duration: 40, cost: 100, price: '28,000₫', when: ['morning'], interests: ['food'], tier: 'budget', meal: 'breakfast', glyph: '🍜' },
  { id: 'banh-xeo-lunch', name: 'Bánh xèo wrapped at the table', category: 'Food', area: 'Han River', description: 'A crisp turmeric pancake torn and wrapped in lettuce with herbs, dipped rather than eaten whole.', duration: 45, cost: 110, price: '30,000₫', interests: ['food'], tier: 'budget', meal: 'lunch', glyph: '🥞' },
  { id: 'my-khe-seafood', name: 'Seafood grill on My Khe Beach', category: 'Food', area: 'My Khe Beach', description: 'Tables set just off the sand, the catch chosen from a tank, and the sound of the surf a few metres away all evening.', duration: 120, cost: 900, price: '250,000₫', when: ['evening'], interests: ['food', 'beaches'], meal: 'dinner', glyph: '🦐' },
  { id: 'han-market-snacks', name: 'Hàn Market snack crawl', category: 'Food', area: 'Han River', description: 'A covered market with a food section tucked at the back, serving quick plates to shoppers rather than tourists.', duration: 60, cost: 130, price: '35,000₫', interests: ['food', 'shopping'], tier: 'budget', glyph: '🥟' },

  // Nature / beaches
  { id: 'my-khe-morning', name: 'My Khe Beach morning swim', category: 'Nature', area: 'My Khe Beach', description: 'A long stretch of pale sand that stays quiet until the sun is fully up, with steady, swimmable surf.', duration: 90, cost: 0, price: 'Free', when: ['morning'], interests: ['beaches'], tier: 'budget', glyph: '🏊' },
  { id: 'marble-mountains', name: 'Marble Mountains cave temples', category: 'Nature', area: 'Ngu Hanh Son', description: 'A cluster of stone outcrops honeycombed with caves and shrines, reached by a mix of steps and a lift for the steepest stretch.', duration: 150, cost: 220, price: '60,000₫', when: ['morning'], interests: ['nature', 'culture'], tags: ['photography'], tier: 'budget', verification: MARBLE_MOUNTAINS_VERIFIED },
  { id: 'son-tra-peninsula', name: 'Sơn Trà Peninsula loop', category: 'Nature', area: 'Son Tra', description: 'A coastal road looping around a forested headland, with the city skyline reappearing at intervals through the trees.', duration: 180, cost: 350, price: '95,000₫', when: ['morning', 'afternoon'], interests: ['nature', 'adventure'], tags: ['photography'], travel: 30, glyph: '🛵' },
  { id: 'ba-na-hills', name: 'Bà Nà Hills cable car and gardens', category: 'Nature', area: 'Ba Na', description: 'A long cable car ascent into cooler mountain air, ending in gardens and a hillside walkway with the valley dropping away below.', duration: 300, cost: 1500, price: '400,000₫', when: ['morning'], interests: ['nature', 'adventure'], tags: ['photography'], travel: 45, glyph: '🚡' },

  // Culture / photography
  { id: 'dragon-bridge-night', name: 'Dragon Bridge at night', category: 'Photography', area: 'Han River', description: 'A river bridge shaped like a dragon along its length, worth timing for the evening light display on the water.', duration: 45, cost: 0, price: 'Free', when: ['evening'], interests: ['photography'], tier: 'budget', glyph: '🐉' },
  { id: 'hoi-an-day-trip', name: 'Hội An old town day trip', category: 'Culture', area: 'Hoi An', description: 'A short ride south to a riverside town of lantern-strung shopfronts and tailor shops, best walked without a fixed plan.', duration: 300, cost: 900, price: '250,000₫', interests: ['culture', 'photography'], tags: ['shopping'], travel: 50, glyph: '🏮' },

  // Nightlife
  { id: 'han-riverside-bars', name: 'Han riverside bar strip', category: 'Nightlife', area: 'Han River', description: 'A run of open-fronted bars along the river promenade, filling up as the bridge lights come on across the water.', duration: 120, cost: 350, price: '95,000₫', when: ['evening'], interests: ['nightlife'], tier: 'budget', glyph: '🍹' },
])

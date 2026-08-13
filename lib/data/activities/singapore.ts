import type { Verification } from '@/lib/types'
import { make } from './shared'

/**
 * Gardens by the Bay is verified against its own official site (fetched
 * directly). Everything else in this file ships unsourced, per
 * `docs/DATA-INTEGRITY.md`.
 */
const GARDENS_VERIFIED: Verification = {
  status: 'verified',
  sourceName: 'Gardens by the Bay',
  sourceUrl: 'https://www.gardensbythebay.com.sg/',
  verifiedAt: '2026-08-13',
  fields: {
    location: 'verified',
    description: 'estimated',
    cost: 'estimated',
    travelMinutes: 'estimated',
    hours: 'unknown',
  },
}

export const singapore = make('singapore', [
  // Food
  { id: 'kaya-toast-breakfast', name: 'Kaya toast and soft eggs', category: 'Food', area: 'Chinatown', description: 'Charcoal-grilled toast with coconut jam, soft-boiled eggs seasoned at the table, and coffee made through a sock filter.', duration: 40, cost: 220, price: 'S$5.50', when: ['morning'], interests: ['food', 'cafes'], tier: 'budget', meal: 'breakfast', glyph: '🍞' },
  { id: 'hawker-lunch', name: 'Hawker centre lunch crawl', category: 'Food', area: 'Chinatown', description: 'One dish from three separate stalls in the same hall, queueing for whichever one has the longest line.', duration: 75, cost: 400, price: 'S$10', interests: ['food'], tier: 'budget', meal: 'lunch', glyph: '🍛' },
  { id: 'chili-crab-dinner', name: 'Chilli crab by the water', category: 'Food', area: 'Marina Bay', description: 'A whole crab in a thick sweet-savoury sauce, eaten with mantou for mopping and gloves that stop being optional halfway through.', duration: 120, cost: 2600, price: 'S$65', when: ['evening'], interests: ['food'], meal: 'dinner', glyph: '🦀' },
  { id: 'satay-by-the-bay', name: 'Satay by the bay', category: 'Food', area: 'Marina Bay', description: 'Skewers grilled over open charcoal at an outdoor stall row, eaten at a plastic table facing the water.', duration: 60, cost: 500, price: 'S$12', when: ['evening'], interests: ['food'], tier: 'budget', meal: 'dinner', glyph: '🍢' },
  { id: 'tiong-bahru-cafes', name: 'Tiong Bahru café morning', category: 'Food', area: 'Tiong Bahru', description: 'Art deco shophouses converted into roasters and bakeries, with a market hall a short walk away for the actual breakfast.', duration: 90, cost: 500, price: 'S$12', when: ['morning'], interests: ['cafes', 'food'], tier: 'budget', glyph: '☕' },

  // Culture
  { id: 'gardens-by-the-bay', name: 'Gardens by the Bay conservatories', category: 'Culture', area: 'Marina Bay', description: 'Domed conservatories and a raised skywalk between towering artificial trees, best timed for the evening light show among them.', duration: 150, cost: 850, price: 'S$20', when: ['afternoon', 'evening'], interests: ['nature', 'photography'], tags: ['culture'], verification: GARDENS_VERIFIED },
  { id: 'chinatown-heritage', name: 'Chinatown shophouse streets', category: 'Culture', area: 'Chinatown', description: 'Painted shophouse façades and incense-filled temple doorways along streets that double as a produce market by day.', duration: 90, cost: 0, price: 'Free', interests: ['culture', 'history'], tags: ['photography'], tier: 'budget' },
  { id: 'kampong-glam', name: 'Kampong Glam and the golden dome', category: 'Culture', area: 'Kampong Glam', description: 'Narrow lanes of textile shops and cafés around a gold-domed mosque, with murals down most of the side streets.', duration: 90, cost: 0, price: 'Free', interests: ['culture', 'photography'], tags: ['shopping'], tier: 'budget' },
  { id: 'little-india-walk', name: 'Little India morning walk', category: 'Culture', area: 'Little India', description: 'Garland stalls, spice shops, and a working temple, loudest and most fragrant early in the day.', duration: 75, cost: 0, price: 'Free', when: ['morning'], interests: ['culture', 'photography'], tier: 'budget' },

  // Photography
  { id: 'marina-bay-skyline', name: 'Marina Bay skyline at dusk', category: 'Photography', area: 'Marina Bay', description: 'A waterfront promenade with the financial district on one side and the hotel’s three towers on the other, best shot as the lights come on.', duration: 60, cost: 0, price: 'Free', when: ['evening'], interests: ['photography'], tier: 'budget' },
  { id: 'sentosa-cable-car', name: 'Sentosa cable car crossing', category: 'Photography', area: 'Sentosa', description: 'A cable car ride out over the harbour to an island of beaches and theme parks, worth the trip for the crossing alone.', duration: 90, cost: 900, price: 'S$22', interests: ['photography', 'adventure'], travel: 30, glyph: '🚡' },

  // Shopping
  { id: 'orchard-road-shopping', name: 'Orchard Road mall run', category: 'Shopping', area: 'Orchard', description: 'Air-conditioned malls stacked end to end along a single boulevard, connected by underground walkways for the hottest part of the day.', duration: 150, cost: 3400, price: 'S$85', when: ['afternoon'], interests: ['shopping'] },
  { id: 'haji-lane-boutiques', name: 'Haji Lane independent boutiques', category: 'Shopping', area: 'Kampong Glam', description: 'A narrow, colourfully painted lane of small independent labels and vintage shops.', duration: 75, cost: 1300, price: 'S$32', when: ['afternoon'], interests: ['shopping', 'photography'] },

  // Nightlife
  { id: 'clarke-quay-nightlife', name: 'Clarke Quay riverside bars', category: 'Nightlife', area: 'Clarke Quay', description: 'Restored warehouses along the river turned into bars and clubs, loud and lit in colour from the water.', duration: 120, cost: 1300, price: 'S$32', when: ['evening'], interests: ['nightlife'], glyph: '🍸' },
])

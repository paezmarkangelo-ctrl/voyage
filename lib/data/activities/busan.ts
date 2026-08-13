import type { Verification } from '@/lib/types'
import { make } from './shared'

/**
 * Haeundae Beach is verified against the Korea Tourism Organization's own
 * site (fetched directly). Everything else in this file ships unsourced,
 * per `docs/DATA-INTEGRITY.md`.
 */
const HAEUNDAE_VERIFIED: Verification = {
  status: 'verified',
  sourceName: 'Korea Tourism Organization (VisitKorea)',
  sourceUrl: 'https://english.visitkorea.or.kr/svc/contents/contentsView.do?vcontsId=111053',
  verifiedAt: '2026-08-13',
  fields: {
    location: 'verified',
    description: 'estimated',
    cost: 'estimated',
    travelMinutes: 'estimated',
    hours: 'unknown',
  },
}

export const busan = make('busan', [
  // Food
  { id: 'dwaeji-gukbap-breakfast', name: 'Dwaeji gukbap for breakfast', category: 'Food', area: 'Seomyeon', description: 'A pork and rice soup that this city claims as its own, seasoned at the table with shrimp paste and chives.', duration: 40, cost: 380, price: '₩9,500', when: ['morning'], interests: ['food'], tier: 'budget', meal: 'breakfast', glyph: '🍲' },
  { id: 'jagalchi-market-lunch', name: 'Jagalchi fish market lunch', category: 'Food', area: 'Jagalchi', description: 'A catch chosen straight from the tanks downstairs and prepared upstairs within the same building.', duration: 90, cost: 1300, price: '₩33,000', interests: ['food'], meal: 'lunch', glyph: '🐟' },
  { id: 'gwangalli-dinner', name: 'Gwangalli seafront dinner', category: 'Food', area: 'Gwangalli', description: 'A table facing the bridge lit up across the bay, with grilled seafood the standard order here.', duration: 120, cost: 1900, price: '₩48,000', when: ['evening'], interests: ['food'], meal: 'dinner', glyph: '🦑' },
  { id: 'ssiat-hotteok', name: 'Ssiat hotteok street snack', category: 'Food', area: 'Nampo', description: 'A sweet stuffed pancake fried to order and handed over in a paper cup, seeds spilling out with the first bite.', duration: 20, cost: 90, price: '₩2,500', interests: ['food'], tier: 'budget', glyph: '🥞' },

  // Nature / beaches
  { id: 'haeundae-beach', name: 'Haeundae Beach', category: 'Nature', area: 'Haeundae', description: 'A long curved city beach backed by a promenade of cafés, busy with swimmers for most of the warmer months.', duration: 150, cost: 0, price: 'Free', when: ['morning', 'afternoon'], interests: ['beaches'], tier: 'budget', glyph: '🏖️', verification: HAEUNDAE_VERIFIED },
  { id: 'gamcheon-village', name: 'Gamcheon Culture Village', category: 'Photography', area: 'Gamcheon', description: 'A hillside of small, brightly painted houses connected by narrow stairways and murals, best explored slowly on foot.', duration: 120, cost: 0, price: 'Free', when: ['morning', 'afternoon'], interests: ['photography', 'culture'], tier: 'budget' },
  { id: 'taejongdae-cliffs', name: 'Taejongdae coastal cliffs', category: 'Nature', area: 'Yeongdo', description: 'A forested loop trail along cliffs facing open sea, with a small train available for the return leg.', duration: 120, cost: 300, price: '₩3,000', when: ['morning'], interests: ['nature', 'photography'], tier: 'budget', travel: 30, glyph: '🌊' },

  // Culture
  { id: 'beomeosa-temple', name: 'Beomeosa mountain temple', category: 'Culture', area: 'Geumjeong', description: 'A working temple set among pine forest partway up a mountain, quiet enough to hear the wind chimes.', duration: 90, cost: 0, price: 'Free', interests: ['culture', 'nature'], tier: 'budget', travel: 40, glyph: '🏯' },
  { id: 'gwangalli-bridge-night', name: 'Gwangan Bridge at night', category: 'Photography', area: 'Gwangalli', description: 'A long suspension bridge lit up in changing colour across the bay, best shot from the beach itself.', duration: 45, cost: 0, price: 'Free', when: ['evening'], interests: ['photography'], tier: 'budget' },

  // Shopping / nightlife
  { id: 'nampo-shopping', name: 'Nampo-dong shopping street', category: 'Shopping', area: 'Nampo', description: 'A dense pedestrian shopping district connected to the fish market, with side alleys of smaller independent stalls.', duration: 90, cost: 900, price: '₩23,000', when: ['afternoon'], interests: ['shopping'] },
  { id: 'seomyeon-nightlife', name: 'Seomyeon bar and karaoke strip', category: 'Nightlife', area: 'Seomyeon', description: 'A dense entertainment district of bars and noraebang rooms, loud and busy well past midnight on weekends.', duration: 120, cost: 900, price: '₩23,000', when: ['evening'], interests: ['nightlife'], glyph: '🎤' },
])

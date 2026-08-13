import type { Verification } from '@/lib/types'
import { make } from './shared'

/**
 * Seongsan Ilchulbong is verified against the Korea Tourism Organization's
 * own site (fetched directly). Everything else in this file ships
 * unsourced, per `docs/DATA-INTEGRITY.md`.
 */
const SEONGSAN_VERIFIED: Verification = {
  status: 'verified',
  sourceName: 'Korea Tourism Organization (VisitKorea)',
  sourceUrl: 'https://english.visitkorea.or.kr/svc/contents/contentsView.do?vcontsId=110731',
  verifiedAt: '2026-08-13',
  fields: {
    location: 'verified',
    description: 'estimated',
    cost: 'estimated',
    travelMinutes: 'estimated',
    hours: 'unknown',
  },
}

export const jeju = make('jeju', [
  // Food
  { id: 'black-pork-breakfast', name: 'Black pork grilled breakfast', category: 'Food', area: 'Jeju City', description: 'The island’s own breed of pig, grilled at the table over charcoal and eaten with a wrap of lettuce and paste.', duration: 60, cost: 900, price: '₩23,000', when: ['morning'], interests: ['food'], meal: 'breakfast', glyph: '🥩' },
  { id: 'haenyeo-seafood', name: 'Diver-caught seafood platter', category: 'Food', area: 'Seongsan', description: 'Shellfish brought up that morning by the island’s free-divers, served raw with little else needed alongside it.', duration: 75, cost: 1500, price: '₩38,000', interests: ['food'], meal: 'lunch', glyph: '🐚' },
  { id: 'citrus-cafe', name: 'Citrus orchard café', category: 'Food', area: 'Seogwipo', description: 'A café built into an active citrus grove, with drinks and desserts made from whatever the trees are producing.', duration: 60, cost: 480, price: '₩12,000', when: ['afternoon'], interests: ['cafes', 'food'], tier: 'budget', glyph: '🍊' },
  { id: 'jeju-noodle-soup', name: 'Gogi guksu noodle soup', category: 'Food', area: 'Jeju City', description: 'A pork-broth noodle soup unique to the island, thick slices of meat laid over the top.', duration: 40, cost: 350, price: '₩9,000', interests: ['food'], tier: 'budget', meal: 'lunch', glyph: '🍜' },
  { id: 'galchi-jorim-dinner', name: 'Galchi jorim braised hairtail', category: 'Food', area: 'Seogwipo', description: 'Silver hairtail braised down with radish in a thick, spicy-sweet sauce, brought to the table still bubbling in its own pot.', duration: 75, cost: 1300, price: '₩33,000', when: ['evening'], interests: ['food'], meal: 'dinner', glyph: '🐟' },

  // Nature
  { id: 'seongsan-ilchulbong', name: 'Seongsan Ilchulbong crater hike', category: 'Nature', area: 'Seongsan', description: 'A short, steep climb up a coastal crater rim, with the whole eastern coastline visible from the top.', duration: 120, cost: 220, price: '₩5,000', when: ['morning'], interests: ['nature', 'adventure'], tags: ['photography'], verification: SEONGSAN_VERIFIED, glyph: '🌋' },
  { id: 'hallasan-trail', name: 'Hallasan lower trail hike', category: 'Nature', area: 'Hallasan', description: 'A forested lower stretch of the island’s central mountain, cooler and quieter than the coast below.', duration: 300, cost: 0, price: 'Free', when: ['morning'], interests: ['nature', 'adventure'], tier: 'budget', travel: 45, glyph: '⛰️' },
  { id: 'manjanggul-cave', name: 'Manjanggul lava tube walk', category: 'Nature', area: 'Manjang', description: 'A cool, cavernous lava tube open for a short walkable stretch, lit just enough to see the rock formations.', duration: 90, cost: 300, price: '₩4,000', interests: ['nature', 'adventure'], tier: 'budget', travel: 35, glyph: '🕳️' },
  { id: 'udo-island-day', name: 'Udo Island bike loop', category: 'Nature', area: 'Udo', description: 'A short ferry to a small offshore island, circled easily by rented bike past beaches and stone walls.', duration: 240, cost: 900, price: '₩23,000', when: ['morning'], interests: ['nature', 'beaches', 'photography'], travel: 40, glyph: '🚲' },
  { id: 'hyeopjae-beach', name: 'Hyeopjae Beach afternoon', category: 'Nature', area: 'Hallim', description: 'A white sand beach with unusually clear shallow water and a small island visible just offshore.', duration: 150, cost: 0, price: 'Free', when: ['afternoon'], interests: ['beaches'], tier: 'budget', glyph: '🏖️' },

  // Culture / shopping
  { id: 'jeju-folk-village', name: 'Jeju folk village walk', category: 'Culture', area: 'Pyoseon', description: 'Reconstructed stone-walled homes showing how the island’s villages were once laid out, thatched roofs and all.', duration: 90, cost: 550, price: '₩14,000', interests: ['culture', 'history'], tier: 'budget' },
  { id: 'jeju-olle-market', name: 'Jeju Dongmun traditional market', category: 'Shopping', area: 'Jeju City', description: 'A covered market of citrus, dried seafood, and street snacks, loud and fast-moving by late morning.', duration: 75, cost: 400, price: '₩10,000', when: ['morning'], interests: ['shopping', 'food'], tier: 'budget' },
])

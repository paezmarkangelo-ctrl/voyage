import type { Verification } from '@/lib/types'
import { make } from './shared'

/**
 * Kinkaku-ji is verified against the temple's own official site (fetched
 * directly). Everything else in this file ships unsourced, per
 * `docs/DATA-INTEGRITY.md`.
 */
const KINKAKUJI_VERIFIED: Verification = {
  status: 'verified',
  sourceName: 'Shōkoku-ji (Kinkaku-ji temple)',
  sourceUrl: 'https://www.shokoku-ji.jp/en/kinkakuji/',
  verifiedAt: '2026-08-13',
  fields: {
    location: 'verified',
    description: 'estimated',
    cost: 'estimated',
    travelMinutes: 'estimated',
    hours: 'unknown',
  },
}

export const kyoto = make('kyoto', [
  // Food
  { id: 'nishiki-breakfast', name: 'Nishiki Market breakfast', category: 'Food', area: 'Nakagyo', description: 'A narrow covered lane of pickle shops, skewer stalls, and knife stores, best walked while the delivery carts are still working.', duration: 75, cost: 700, price: '¥1,900', when: ['morning'], interests: ['food'], tags: ['photography'], tier: 'budget', meal: 'breakfast', glyph: '🍢' },
  { id: 'gion-tofu-lunch', name: 'Tofu kaiseki near Gion', category: 'Food', area: 'Gion', description: 'A set lunch built entirely around tofu prepared several different ways, served in a room facing a small garden.', duration: 90, cost: 2600, price: '¥7,000', interests: ['food'], meal: 'lunch', glyph: '🍲' },
  { id: 'pontocho-dinner', name: 'Pontochō riverside dinner', category: 'Food', area: 'Pontocho', description: 'A narrow lane of small restaurants backing onto the river, some with a platform seating you directly over the water in warmer months.', duration: 120, cost: 2900, price: '¥7,800', when: ['evening'], interests: ['food'], meal: 'dinner' },
  { id: 'ramen-kyoto-station', name: 'Ramen alley near the station', category: 'Food', area: 'Kyoto Station', description: 'A short corridor of competing ramen counters stacked above the station concourse, each with its own queue.', duration: 45, cost: 480, price: '¥1,300', interests: ['food'], tier: 'budget', meal: 'lunch', glyph: '🍜' },
  { id: 'kyoto-matcha-cafe', name: 'Matcha café in Uji-style Kyoto', category: 'Food', area: 'Higashiyama', description: 'A single-room café serving whisked matcha and a small sweet, with a bench outside for whoever the room is too full for.', duration: 60, cost: 480, price: '¥1,300', when: ['afternoon'], interests: ['cafes', 'food'], tier: 'budget', glyph: '🍵' },

  // Culture
  { id: 'kinkakuji', name: 'Kinkaku-ji, the Golden Pavilion', category: 'Culture', area: 'Kita', description: 'A gilded pavilion set over a still pond, walked as a single loop through a garden built to keep the view changing at every turn.', duration: 75, cost: 190, price: '¥500', when: ['morning'], interests: ['culture', 'photography'], tags: ['history'], tier: 'budget', verification: KINKAKUJI_VERIFIED },
  { id: 'fushimi-inari-walk', name: 'Fushimi Inari torii gate trail', category: 'Culture', area: 'Fushimi', description: 'A path of close-set vermilion gates climbing the hillside, thinning out the further you walk past the main shrine buildings.', duration: 150, cost: 0, price: 'Free', when: ['morning'], interests: ['culture', 'photography'], tags: ['adventure'], tier: 'budget', glyph: '⛩️' },
  { id: 'kiyomizu-dera', name: 'Kiyomizu-dera wooden terrace', category: 'Culture', area: 'Higashiyama', description: 'A temple stage built out over the hillside on wooden supports, reached by a lane of sweet shops and pottery stalls.', duration: 90, cost: 190, price: '¥500', when: ['morning', 'afternoon'], interests: ['culture', 'history'], tags: ['photography'], tier: 'budget' },
  { id: 'gion-evening-walk', name: 'Gion lantern-lit streets', category: 'Culture', area: 'Gion', description: 'Wooden teahouse façades along a quiet lane, best walked slowly and without a phone raised the whole way.', duration: 60, cost: 0, price: 'Free', when: ['evening'], interests: ['culture', 'photography'], tags: ['history'], tier: 'budget' },
  { id: 'nijo-castle', name: 'Nijō Castle grounds', category: 'Culture', area: 'Nakagyo', description: 'A moated compound with painted sliding doors and floors built to announce a footstep before it arrives.', duration: 90, cost: 380, price: '¥1,000', interests: ['culture', 'history'], tier: 'budget', glyph: '🏯' },

  // Nature
  { id: 'arashiyama-bamboo', name: 'Arashiyama bamboo grove walk', category: 'Nature', area: 'Arashiyama', description: 'A short path between tall bamboo stems that filter the light into moving strips overhead.', duration: 60, cost: 0, price: 'Free', when: ['morning'], interests: ['nature', 'photography'], tier: 'budget' },
  { id: 'philosophers-path', name: "Philosopher's Path canal walk", category: 'Nature', area: 'Higashiyama', description: 'A stone path beside a narrow canal, lined with trees the whole way and quiet enough for actual thinking.', duration: 75, cost: 0, price: 'Free', when: ['morning', 'afternoon'], interests: ['nature', 'photography'], tier: 'budget' },

  // Shopping
  { id: 'kyoto-crafts', name: 'Teramachi crafts and stationery street', category: 'Shopping', area: 'Nakagyo', description: 'A covered street of small shops selling paper, ceramics, and tools made a short distance from where they are sold.', duration: 90, cost: 1500, price: '¥4,000', when: ['afternoon'], interests: ['shopping'] },

  // Nightlife / cafés
  { id: 'pontocho-bars', name: 'Pontochō bar lane', category: 'Nightlife', area: 'Pontocho', description: 'Narrow-fronted bars stacked along the same lane as dinner, most seating only a small handful at a time.', duration: 120, cost: 1900, price: '¥5,000', when: ['evening'], interests: ['nightlife'], glyph: '🍶' },
])

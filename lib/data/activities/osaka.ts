import type { Verification } from '@/lib/types'
import { make } from './shared'

/**
 * Osaka Castle Park is verified against the Osaka Convention & Tourism
 * Bureau's own site (fetched directly, not recalled from model knowledge —
 * see `docs/DATA-INTEGRITY.md` §3). Everything else in this file is the same
 * hand-written, unsourced-but-real catalogue as the rest of Voyage's data.
 */
const OSAKA_CASTLE_VERIFIED: Verification = {
  status: 'verified',
  sourceName: 'Osaka Convention & Tourism Bureau (OSAKA-INFO)',
  sourceUrl: 'https://osaka-info.jp/en/spot/osaka-castle-park/',
  verifiedAt: '2026-08-13',
  fields: {
    location: 'verified',
    description: 'estimated',
    cost: 'estimated',
    travelMinutes: 'estimated',
    hours: 'unknown',
  },
}

export const osaka = make('osaka', [
  // Food
  { id: 'kuromon-breakfast', name: 'Kuromon Ichiba Market breakfast', category: 'Food', area: 'Nippombashi', description: 'A covered market lane of seafood skewers and fruit stalls, eaten standing between one counter and the next before the crowds catch up.', duration: 75, cost: 750, price: '¥2,000', when: ['morning'], interests: ['food'], tags: ['photography'], tier: 'budget', meal: 'breakfast', glyph: '🦐' },
  { id: 'takoyaki-dotonbori', name: 'Takoyaki stand in Dotonbori', category: 'Food', area: 'Dotonbori', description: 'Batter poured, turned with two picks, and handed over in a paper boat still too hot to eat. Everyone has an opinion on whose stall is best.', duration: 30, cost: 220, price: '¥600', interests: ['food'], tier: 'budget', meal: 'lunch', glyph: '🐙' },
  { id: 'okonomiyaki-dotonbori', name: 'Okonomiyaki griddled at the table', category: 'Food', area: 'Dotonbori', description: 'A savoury pancake mixed and cooked in front of you, finished with a sauce brush and a scattering of dried flakes that curl in the heat.', duration: 60, cost: 700, price: '¥1,900', interests: ['food'], tier: 'budget', meal: 'lunch', glyph: '🥞' },
  { id: 'kushikatsu-shinsekai', name: 'Kushikatsu counter in Shinsekai', category: 'Food', area: 'Shinsekai', description: 'Skewers breaded and fried one at a time, dipped once in a shared sauce pot under a sign asking you not to dip twice.', duration: 75, cost: 900, price: '¥2,400', when: ['evening'], interests: ['food'], tags: ['nightlife'], meal: 'dinner', glyph: '🍢' },
  { id: 'namba-ramen', name: 'Late ramen counter near Namba', category: 'Food', area: 'Namba', description: 'A short queue, a ticket machine, and a bowl finished before the seat next to you empties.', duration: 45, cost: 480, price: '¥1,300', when: ['evening'], interests: ['food'], tier: 'budget', meal: 'dinner', glyph: '🍜' },
  { id: 'shinsaibashi-kaiseki', name: 'Kaiseki dinner in Shinsaibashi', category: 'Food', area: 'Shinsaibashi', description: 'A set sequence of small, precise courses in a quiet room set back from the arcade outside.', duration: 150, cost: 6200, price: '¥16,500', when: ['evening'], interests: ['food'], tier: 'premium', meal: 'dinner' },

  // Culture
  { id: 'osaka-castle-park', name: 'Osaka Castle Park', category: 'Culture', area: 'Chuo', description: 'A wide moated park built around a rebuilt tower, with lawns that fill with people the moment the weather allows it.', duration: 120, cost: 190, price: '¥600', when: ['morning', 'afternoon'], interests: ['culture', 'history'], tags: ['photography'], tier: 'budget', verification: OSAKA_CASTLE_VERIFIED },
  { id: 'shitenno-ji', name: 'Shitennō-ji temple grounds', category: 'Culture', area: 'Tennoji', description: 'A working temple complex with a tiered pagoda visible from most of the surrounding blocks, and a turtle pond most visitors find by accident.', duration: 75, cost: 110, price: '¥300', interests: ['culture', 'history'], tier: 'budget', glyph: '🏯' },
  { id: 'osaka-history-museum', name: 'Osaka Museum of History', category: 'Culture', area: 'Chuo', description: 'Floor after floor of reconstructed streetscapes, with the castle framed in the window at the top.', duration: 90, cost: 380, price: '¥600', interests: ['culture', 'history'], tier: 'budget', glyph: '🏛️' },

  // Photography
  { id: 'dotonbori-signs-night', name: 'Dotonbori signs after dark', category: 'Photography', area: 'Dotonbori', description: 'Illuminated billboards stacked along the canal, best shot from the bridge once the crowd thickens into a blur.', duration: 60, cost: 0, price: 'Free', when: ['evening'], interests: ['photography', 'nightlife'], tier: 'budget', glyph: '🌃' },
  { id: 'umeda-sky-deck', name: 'Umeda Sky Building rooftop deck', category: 'Photography', area: 'Umeda', description: 'An open-air ring connecting two towers, with the whole grid of the city laid out on every side.', duration: 60, cost: 570, price: '¥1,500', when: ['evening'], interests: ['photography'], glyph: '🌇' },
  { id: 'nakanoshima-walk', name: 'Nakanoshima riverside walk', category: 'Nature', area: 'Nakanoshima', description: 'A narrow island park between two river channels, with the old public hall lit up on one bank by evening.', duration: 60, cost: 0, price: 'Free', when: ['morning', 'afternoon'], interests: ['nature', 'photography'], tier: 'budget' },

  // Shopping
  { id: 'shinsaibashi-arcade', name: 'Shinsaibashi covered arcade', category: 'Shopping', area: 'Shinsaibashi', description: 'A long roofed shopping street running block after block, equally good for flagship stores and the shops squeezed between them.', duration: 120, cost: 2200, price: '¥6,000', when: ['afternoon'], interests: ['shopping'] },
  { id: 'kuromon-shopping', name: 'Kuromon Ichiba Market browse', category: 'Shopping', area: 'Nippombashi', description: 'Stalls selling produce, knives, and seafood packed for travel, worth a second slower lap after breakfast.', duration: 60, cost: 750, price: '¥2,000', when: ['morning', 'afternoon'], interests: ['shopping', 'food'], tier: 'budget' },

  // Nightlife / cafés
  { id: 'namba-bar-crawl', name: 'Namba back-alley bar crawl', category: 'Nightlife', area: 'Namba', description: 'A cluster of small bars down side streets off the main strip, each with room for a handful of stools.', duration: 120, cost: 1900, price: '¥5,000', when: ['evening'], interests: ['nightlife'], glyph: '🍸' },
  { id: 'shinsekai-retro-bar', name: 'Shinsekai retro bar hop', category: 'Nightlife', area: 'Shinsekai', description: 'A district that has kept its old neon and its old prices, with standing bars that spill onto the pavement by evening.', duration: 120, cost: 1300, price: '¥3,500', when: ['evening'], interests: ['nightlife'], tier: 'budget', glyph: '🍺' },
  { id: 'nakazakicho-cafes', name: 'Nakazakichō café wander', category: 'Food', area: 'Nakazakicho', description: 'Old wooden houses converted into single-room cafés, none of them signposted from the main road.', duration: 90, cost: 420, price: '¥1,100', when: ['morning', 'afternoon'], interests: ['cafes'], tier: 'budget', glyph: '☕' },
])

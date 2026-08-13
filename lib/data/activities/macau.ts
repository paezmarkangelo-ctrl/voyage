import type { Verification } from '@/lib/types'
import { make } from './shared'

/**
 * The Ruins of St. Paul's are verified against Macau's Cultural Affairs
 * Bureau (fetched directly, a `.gov.mo` government domain). Everything else
 * in this file ships unsourced, per `docs/DATA-INTEGRITY.md`.
 */
const RUINS_VERIFIED: Verification = {
  status: 'verified',
  sourceName: 'Macau Cultural Affairs Bureau (Instituto Cultural)',
  sourceUrl: 'https://www.icm.gov.mo/en/StPaul',
  verifiedAt: '2026-08-13',
  fields: {
    location: 'verified',
    description: 'estimated',
    cost: 'estimated',
    travelMinutes: 'estimated',
    hours: 'unknown',
  },
}

export const macau = make('macau', [
  // Food
  { id: 'egg-tart-breakfast', name: 'Egg tart from a bakery queue', category: 'Food', area: 'Historic Centre', description: 'A flaky-cased custard tart eaten still warm outside the bakery, from a queue that rarely gets shorter.', duration: 30, cost: 60, price: 'MOP 12', when: ['morning'], interests: ['food'], tier: 'budget', meal: 'breakfast', glyph: '🥧' },
  { id: 'macanese-lunch', name: 'Macanese set lunch', category: 'Food', area: 'Historic Centre', description: 'A blend of Portuguese and Cantonese cooking found nowhere else, served in a room with more history than seats.', duration: 75, cost: 500, price: 'MOP 100', interests: ['food'], meal: 'lunch', glyph: '🍛' },
  { id: 'pork-chop-bun', name: 'Pork chop bun at a corner café', category: 'Food', area: 'Taipa', description: 'A bone-in pork chop wedged into a crusty roll, eaten standing at a counter with a coffee.', duration: 30, cost: 90, price: 'MOP 18', interests: ['food'], tier: 'budget', meal: 'lunch', glyph: '🥪' },
  { id: 'portuguese-dinner', name: 'Portuguese dinner in Taipa Village', category: 'Food', area: 'Taipa', description: 'Salt cod and grilled sardines in a small dining room down a lane of restored village houses.', duration: 120, cost: 1300, price: 'MOP 260', when: ['evening'], interests: ['food'], meal: 'dinner' },
  { id: 'almond-cookie-shop', name: 'Almond cookie shop sampling', category: 'Food', area: 'Historic Centre', description: 'Cookies pressed and baked in the shopfront window, with samples handed out before you have finished browsing.', duration: 30, cost: 0, price: 'Free sample', interests: ['food', 'shopping'], tier: 'budget', glyph: '🍪' },

  // Culture
  { id: 'ruins-of-st-pauls', name: "Ruins of St. Paul's façade", category: 'Culture', area: 'Historic Centre', description: 'A carved stone façade standing alone at the top of a wide stone stairway, all that remains of the church behind it.', duration: 60, cost: 0, price: 'Free', interests: ['culture', 'history'], tags: ['photography'], tier: 'budget', verification: RUINS_VERIFIED },
  { id: 'a-ma-temple', name: 'A-Ma Temple terraces', category: 'Culture', area: 'Barra', description: 'A temple built up a rocky hillside in tiers, incense smoke drifting between the shrines at every level.', duration: 60, cost: 0, price: 'Free', interests: ['culture', 'history'], tier: 'budget', glyph: '🏮' },
  { id: 'senado-square', name: 'Senado Square wave-patterned pavement', category: 'Culture', area: 'Historic Centre', description: 'A pedestrian square paved in a rolling black-and-white pattern, ringed by colonial-era façades now mostly shopfronts.', duration: 60, cost: 0, price: 'Free', interests: ['culture', 'photography'], tier: 'budget' },
  { id: 'taipa-village-walk', name: 'Taipa Village backstreets', category: 'Culture', area: 'Taipa', description: 'Pastel-painted houses and shrine-lined alleys a world away from the casino skyline a short walk beyond.', duration: 75, cost: 0, price: 'Free', interests: ['culture', 'photography'], tier: 'budget' },

  // Photography / nightlife
  { id: 'macau-tower-view', name: 'Macau Tower observation deck', category: 'Photography', area: 'Macau Peninsula', description: 'A high circular deck looking back over the peninsula and across to the casino strip after dark.', duration: 60, cost: 550, price: 'MOP 110', when: ['evening'], interests: ['photography'], glyph: '🗼' },
  { id: 'cotai-strip-night', name: 'Cotai Strip lights at night', category: 'Photography', area: 'Cotai', description: 'A row of casino resorts lit up along one boulevard, each competing with the last for the brighter façade.', duration: 60, cost: 0, price: 'Free', when: ['evening'], interests: ['photography', 'nightlife'], tier: 'budget' },
  { id: 'macau-casino-floor', name: 'A walk through a casino floor', category: 'Nightlife', area: 'Cotai', description: 'Table games and slot floors open around the clock, worth a look even without playing a hand.', duration: 60, cost: 0, price: 'Free to enter', when: ['evening'], interests: ['nightlife'], tier: 'budget', glyph: '🎰' },

  // Shopping
  { id: 'senado-square-shops', name: 'Senado Square shopping streets', category: 'Shopping', area: 'Historic Centre', description: 'Jewellery, cookie, and souvenir shops lining the streets radiating out from the square.', duration: 90, cost: 700, price: 'MOP 140', when: ['afternoon'], interests: ['shopping'] },
])

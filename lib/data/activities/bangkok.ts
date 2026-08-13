import type { Verification } from '@/lib/types'
import { make } from './shared'

/**
 * The Grand Palace / Wat Phra Kaew is verified against the Bureau of the
 * Royal Household's own site (fetched directly). Everything else in this
 * file ships unsourced, per `docs/DATA-INTEGRITY.md`.
 */
const GRAND_PALACE_VERIFIED: Verification = {
  status: 'verified',
  sourceName: 'Bureau of the Royal Household, Kingdom of Thailand',
  sourceUrl: 'https://www.royalgrandpalace.th/en/home',
  verifiedAt: '2026-08-13',
  fields: {
    location: 'verified',
    description: 'estimated',
    cost: 'estimated',
    travelMinutes: 'estimated',
    hours: 'unknown',
  },
}

export const bangkok = make('bangkok', [
  // Food
  { id: 'jok-breakfast', name: 'Jók rice porridge breakfast', category: 'Food', area: 'Sukhumvit', description: 'Rice porridge with minced pork and a soft egg cracked in at the counter, finished with fried garlic and ginger.', duration: 30, cost: 90, price: '฿55', when: ['morning'], interests: ['food'], tier: 'budget', meal: 'breakfast', glyph: '🍚' },
  { id: 'pad-thai-cart', name: 'Pad thai from a street cart', category: 'Food', area: 'Old City', description: 'Noodles tossed in a well-worn wok over a single burner, wrapped in banana leaf if you ask for it to go.', duration: 25, cost: 75, price: '฿50', interests: ['food'], tier: 'budget', meal: 'lunch', glyph: '🍜' },
  { id: 'chatuchak-food', name: 'Chatuchak market food stalls', category: 'Food', area: 'Chatuchak', description: 'A maze of covered stalls between the shopping aisles, best used to break up a market visit rather than as a sit-down meal.', duration: 60, cost: 220, price: '฿150', when: ['morning', 'afternoon'], interests: ['food', 'shopping'], tier: 'budget', glyph: '🍢' },
  { id: 'rooftop-bangkok-dinner', name: 'Rooftop dinner over Sukhumvit', category: 'Food', area: 'Sukhumvit', description: 'An open-air floor high above the traffic, with the skyline lit up on every side by the time dinner is done.', duration: 120, cost: 2900, price: '฿2,000', when: ['evening'], interests: ['food'], tier: 'premium', meal: 'dinner' },
  { id: 'khao-san-food', name: 'Khao San Road food stalls', category: 'Food', area: 'Old City', description: 'Grilled skewers and fruit shakes sold along a strip built for tourists, loud and lit late into the night.', duration: 75, cost: 260, price: '฿180', when: ['evening'], interests: ['food', 'nightlife'], tier: 'budget', meal: 'dinner', glyph: '🍡' },

  // Culture
  { id: 'grand-palace', name: 'Grand Palace and Wat Phra Kaew', category: 'Culture', area: 'Old City', description: 'A walled royal compound of gilded spires and a temple hall holding the country’s most revered Buddha image, dress code strictly enforced at the gate.', duration: 150, cost: 1800, price: '฿500', when: ['morning'], interests: ['culture', 'history'], tags: ['photography'], verification: GRAND_PALACE_VERIFIED },
  { id: 'wat-arun', name: 'Wat Arun riverside temple', category: 'Culture', area: 'Thonburi', description: 'A porcelain-encrusted spire on the far bank of the river, best crossed to by the small cross-river ferry.', duration: 75, cost: 370, price: '฿250', when: ['afternoon'], interests: ['culture', 'photography'], travel: 20, glyph: '⛩️' },
  { id: 'wat-pho-reclining', name: 'Wat Pho reclining Buddha hall', category: 'Culture', area: 'Old City', description: 'A gold-leafed reclining figure that fills its entire hall, with a walkway around it just wide enough for the crowd.', duration: 75, cost: 370, price: '฿300', interests: ['culture', 'history'], glyph: '🛕' },
  { id: 'chinatown-yaowarat', name: 'Yaowarat Chinatown evening walk', category: 'Culture', area: 'Chinatown', description: 'Neon shop signs and food stalls packed onto one long street, loudest and liveliest after the sun goes down.', duration: 90, cost: 0, price: 'Free', when: ['evening'], interests: ['culture', 'photography'], tags: ['food'], tier: 'budget' },

  // River / photography
  { id: 'chao-phraya-boat', name: 'Chao Phraya river ferry ride', category: 'Photography', area: 'Old City', description: 'A public commuter boat that doubles as the cheapest skyline tour in the city, temples and hotels sliding past on both banks.', duration: 60, cost: 60, price: '฿40', interests: ['photography'], tier: 'budget', glyph: '⛴️' },

  // Shopping
  { id: 'chatuchak-market', name: 'Chatuchak Weekend Market', category: 'Shopping', area: 'Chatuchak', description: 'Thousands of stalls under one roof system, organised loosely enough that getting lost is part of the visit.', duration: 150, cost: 1800, price: '฿1,200', when: ['morning', 'afternoon'], interests: ['shopping'] },
  { id: 'siam-mall-run', name: 'Siam district mall run', category: 'Shopping', area: 'Siam', description: 'Connected malls along an elevated walkway, air-conditioned end to end for the hottest part of the day.', duration: 120, cost: 2200, price: '฿1,500', when: ['afternoon'], interests: ['shopping'] },

  // Nightlife
  { id: 'khao-san-nightlife', name: 'Khao San Road bar strip', category: 'Nightlife', area: 'Old City', description: 'A backpacker strip of bars and street performers that runs loud until the early hours.', duration: 120, cost: 550, price: '฿380', when: ['evening'], interests: ['nightlife'], tier: 'budget', glyph: '🍹' },
  { id: 'sky-bar-cocktails', name: 'Sky bar cocktails', category: 'Nightlife', area: 'Silom', description: 'A rooftop bar circling the top of a tower, the river and the whole downtown skyline laid out below the rail.', duration: 90, cost: 2600, price: '฿1,800', when: ['evening'], interests: ['nightlife'], tier: 'premium', glyph: '🍸' },
])

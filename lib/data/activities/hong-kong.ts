import type { Verification } from '@/lib/types'
import { make } from './shared'

/**
 * The Star Ferry is verified against the ferry operator's own site (fetched
 * directly). Everything else in this file ships unsourced, per
 * `docs/DATA-INTEGRITY.md`.
 */
const STAR_FERRY_VERIFIED: Verification = {
  status: 'verified',
  sourceName: 'Star Ferry Company Limited',
  sourceUrl: 'https://www.starferry.com.hk/en/home',
  verifiedAt: '2026-08-13',
  fields: {
    location: 'verified',
    description: 'estimated',
    cost: 'estimated',
    travelMinutes: 'estimated',
    hours: 'unknown',
  },
}

export const hongKong = make('hong-kong', [
  // Food
  { id: 'dim-sum-breakfast', name: 'Dim sum trolley breakfast', category: 'Food', area: 'Central', description: 'Steamer baskets wheeled between tables, chosen by pointing rather than reading, in a room loud with conversation.', duration: 75, cost: 480, price: 'HK$120', when: ['morning'], interests: ['food'], meal: 'breakfast', glyph: '🥟' },
  { id: 'cha-chaan-teng', name: 'Cha chaan teng set lunch', category: 'Food', area: 'Sham Shui Po', description: 'A local diner serving a fixed lunch of noodles or rice with milk tea, service brisk enough to turn a table in twenty minutes.', duration: 40, cost: 260, price: 'HK$65', interests: ['food'], tier: 'budget', meal: 'lunch', glyph: '🍜' },
  { id: 'temple-street-dinner', name: 'Temple Street night market food', category: 'Food', area: 'Yau Ma Tei', description: 'Plastic-stool seafood stalls under string lights, with fortune tellers and street performers working the same lane.', duration: 90, cost: 550, price: 'HK$140', when: ['evening'], interests: ['food', 'nightlife'], tags: ['photography'], meal: 'dinner', glyph: '🦞' },
  { id: 'roast-goose-lunch', name: 'Roast goose over rice', category: 'Food', area: 'Central', description: 'A whole bird hung in the window and carved to order, the skin and rice both worth the short wait.', duration: 45, cost: 400, price: 'HK$100', interests: ['food'], meal: 'lunch', glyph: '🍗' },
  { id: 'peak-afternoon-tea', name: 'Afternoon tea above the harbour', category: 'Food', area: 'The Peak', description: 'A tiered stand of pastries and finger sandwiches, served with the whole skyline framed in the window beside you.', duration: 90, cost: 1300, price: 'HK$320', when: ['afternoon'], interests: ['food', 'cafes'], tier: 'premium' },

  // Culture / photography
  { id: 'star-ferry-crossing', name: 'Star Ferry harbour crossing', category: 'Photography', area: 'Tsim Sha Tsui', description: 'A short green-and-white ferry ride across the harbour, one of the cheapest skyline views in the city on both legs of the trip.', duration: 30, cost: 15, price: 'HK$4', interests: ['photography'], tier: 'budget', glyph: '⛴️', verification: STAR_FERRY_VERIFIED },
  { id: 'victoria-peak-tram', name: 'Victoria Peak by tram', category: 'Photography', area: 'The Peak', description: 'A steep funicular climb to the highest point on the island, with a viewing terrace looking straight down over the skyline.', duration: 120, cost: 700, price: 'HK$175', when: ['evening'], interests: ['photography'], tags: ['nature'], glyph: '🚡' },
  { id: 'man-mo-temple', name: 'Man Mo Temple incense hall', category: 'Culture', area: 'Sheung Wan', description: 'A small, smoke-filled temple hung with enormous spiral incense coils burning slowly overhead.', duration: 30, cost: 0, price: 'Free', interests: ['culture', 'history'], tier: 'budget', glyph: '🏮' },
  { id: 'tian-tan-buddha', name: 'Tian Tan Buddha on Lantau', category: 'Culture', area: 'Ngong Ping', description: 'A large bronze figure seated on a hilltop plateau, reached by a cable car ride across forested hills.', duration: 240, cost: 1100, price: 'HK$280', when: ['morning'], interests: ['culture', 'nature'], tags: ['photography'], travel: 60, glyph: '🗿' },

  // Shopping
  { id: 'mong-kok-markets', name: 'Mong Kok street markets', category: 'Shopping', area: 'Mong Kok', description: 'Ladies Market and the surrounding lanes packed stall to stall, negotiating expected on most of them.', duration: 120, cost: 700, price: 'HK$180', when: ['afternoon', 'evening'], interests: ['shopping'], tier: 'budget' },
  { id: 'central-shopping', name: 'Central and IFC shopping', category: 'Shopping', area: 'Central', description: 'Flagship stores connected by elevated walkways, escaping both the traffic and the humidity outside.', duration: 120, cost: 3400, price: 'HK$850', when: ['afternoon'], interests: ['shopping'], tier: 'premium' },

  // Nightlife
  { id: 'lan-kwai-fong', name: 'Lan Kwai Fong bar streets', category: 'Nightlife', area: 'Central', description: 'A steep cluster of streets packed with bars, spilling onto the pavement by mid-evening.', duration: 120, cost: 900, price: 'HK$230', when: ['evening'], interests: ['nightlife'], glyph: '🍸' },
])

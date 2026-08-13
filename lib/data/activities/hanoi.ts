import type { Verification } from '@/lib/types'
import { make } from './shared'

/**
 * The Old Quarter is verified against Viet Nam National Authority of
 * Tourism's own site (fetched directly). Everything else in this file ships
 * unsourced, per `docs/DATA-INTEGRITY.md`.
 */
const OLD_QUARTER_VERIFIED: Verification = {
  status: 'verified',
  sourceName: 'Viet Nam National Authority of Tourism (vietnam.travel)',
  sourceUrl: 'https://vietnam.travel/things-to-do/explore-old-quarter-your-way',
  verifiedAt: '2026-08-13',
  fields: {
    location: 'verified',
    description: 'estimated',
    cost: 'estimated',
    travelMinutes: 'estimated',
    hours: 'unknown',
  },
}

export const hanoi = make('hanoi', [
  // Food
  { id: 'pho-breakfast', name: 'Phở at a corner stall', category: 'Food', area: 'Old Quarter', description: 'A plastic stool, a bowl handed over before you sit, and a tray of herbs you add yourself.', duration: 30, cost: 90, price: '25,000₫', when: ['morning'], interests: ['food'], tier: 'budget', meal: 'breakfast', glyph: '🍜' },
  { id: 'egg-coffee', name: 'Egg coffee in a quiet café', category: 'Food', area: 'Old Quarter', description: 'A thick whipped topping over strong coffee, served in a room that has not rearranged its furniture in a long time.', duration: 45, cost: 90, price: '25,000₫', when: ['morning'], interests: ['cafes', 'food'], tier: 'budget', meal: 'breakfast', glyph: '☕' },
  { id: 'bun-cha-lunch', name: 'Bún chả for lunch', category: 'Food', area: 'Old Quarter', description: 'Grilled pork over noodles and herbs, dipped rather than eaten straight, at a room that empties fast and refills faster.', duration: 45, cost: 110, price: '30,000₫', interests: ['food'], tier: 'budget', meal: 'lunch', glyph: '🍖' },
  { id: 'banh-mi-cart', name: 'Bánh mì from a street cart', category: 'Food', area: 'Old Quarter', description: 'Assembled in under a minute from a cart that has clearly done this many thousands of times.', duration: 20, cost: 55, price: '15,000₫', interests: ['food'], tier: 'budget', meal: 'lunch', glyph: '🥖' },
  { id: 'bun-bo-nam-bo', name: 'Bún bò Nam Bộ counter', category: 'Food', area: 'Old Quarter', description: 'Noodles tossed at the table rather than served in broth, with beef and crushed peanut folded through.', duration: 45, cost: 130, price: '35,000₫', interests: ['food'], tier: 'budget', meal: 'lunch', glyph: '🥗' },
  { id: 'hanoi-tasting-dinner', name: 'Tasting menu near the Old Quarter', category: 'Food', area: 'Old Quarter', description: 'A long sequence of small northern dishes, plated with more care than the room around it suggests.', duration: 150, cost: 2200, price: '600,000₫', when: ['evening'], interests: ['food'], tier: 'premium', meal: 'dinner' },
  { id: 'bia-hoi-corner', name: 'Bia hơi corner in the evening', category: 'Food', area: 'Old Quarter', description: 'Plastic stools spilling onto the pavement, a keg wheeled out at dusk, and grilled snacks passed around the circle.', duration: 90, cost: 130, price: '35,000₫', when: ['evening'], interests: ['food', 'nightlife'], tier: 'budget', meal: 'dinner', glyph: '🍺' },

  // Culture
  { id: 'hanoi-old-quarter', name: 'Old Quarter guild streets', category: 'Culture', area: 'Old Quarter', description: 'Streets still loosely organised by the trade that once filled them, walked without a fixed route in mind.', duration: 120, cost: 0, price: 'Free', interests: ['culture', 'history'], tags: ['photography'], tier: 'budget', verification: OLD_QUARTER_VERIFIED },
  { id: 'hoan-kiem-walk', name: 'Hoàn Kiếm Lake morning loop', category: 'Culture', area: 'Hoan Kiem', description: 'A lake ringed by trees and a red bridge leading to a small island temple, liveliest with joggers before the heat sets in.', duration: 60, cost: 0, price: 'Free', when: ['morning'], interests: ['culture', 'nature'], tags: ['photography'], tier: 'budget' },
  { id: 'temple-of-literature', name: 'Temple of Literature courtyards', category: 'Culture', area: 'Dong Da', description: 'A sequence of walled courtyards dedicated to scholarship, with stone markers standing in rows across one of them.', duration: 90, cost: 110, price: '30,000₫', interests: ['culture', 'history'], tier: 'budget', glyph: '⛩️' },
  { id: 'water-puppet-show', name: 'Water puppet theatre', category: 'Culture', area: 'Hoan Kiem', description: 'Figures worked from behind a screen across a pool of water, accompanied by a live band at the side of the stage.', duration: 60, cost: 370, price: '100,000₫', when: ['evening'], interests: ['culture'], glyph: '🎭' },
  { id: 'train-street', name: 'Train Street', category: 'Photography', area: 'Old Quarter', description: 'Houses built close enough to the tracks that café tables fold away when the signal changes, for the few minutes the train actually passes.', duration: 45, cost: 130, price: '35,000₫', interests: ['photography'], tags: ['adventure'], tier: 'budget' },

  // Shopping
  { id: 'dong-xuan-market', name: 'Đồng Xuân Market', category: 'Shopping', area: 'Old Quarter', description: 'A multi-floor covered market of textiles, hardware, and snacks, considerably less crowded on its upper level.', duration: 75, cost: 220, price: '60,000₫', when: ['morning', 'afternoon'], interests: ['shopping'], tier: 'budget' },
  { id: 'old-quarter-shops', name: 'Old Quarter craft shops', category: 'Shopping', area: 'Old Quarter', description: 'Lacquerware, embroidery, and paper goods sold from shopfronts barely wider than the doorway.', duration: 90, cost: 550, price: '150,000₫', when: ['afternoon'], interests: ['shopping'] },

  // Nightlife
  { id: 'ta-hien-corner', name: 'Tạ Hiện beer corner', category: 'Nightlife', area: 'Old Quarter', description: 'A junction of low plastic stools and cold draft beer, loud enough by nine that conversation moves to shouting.', duration: 120, cost: 260, price: '70,000₫', when: ['evening'], interests: ['nightlife'], tier: 'budget', glyph: '🍻' },
])

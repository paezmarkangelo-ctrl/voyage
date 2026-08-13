import { make } from './shared'

export const phuket = make('phuket', [
  // Food
  { id: 'phuket-town-breakfast', name: 'Sino-Portuguese shophouse breakfast', category: 'Food', area: 'Phuket Town', description: 'Coffee and roti at a corner shop beneath a row of painted colonial-era shophouses, still mostly a local crowd.', duration: 40, cost: 90, price: '฿60', when: ['morning'], interests: ['food', 'cafes'], tier: 'budget', meal: 'breakfast', glyph: '☕' },
  { id: 'phuket-seafood-market', name: 'Seafood picked and grilled at the market', category: 'Food', area: 'Rawai', description: 'Fish and shellfish chosen straight from ice at the market and carried next door to be grilled to order.', duration: 90, cost: 900, price: '฿620', when: ['evening'], interests: ['food'], meal: 'dinner', glyph: '🦞' },
  { id: 'phuket-night-market', name: 'Phuket Town night market stalls', category: 'Food', area: 'Phuket Town', description: 'A weekend street market of food stalls and secondhand goods, filling an entire closed-off road.', duration: 90, cost: 260, price: '฿180', when: ['evening'], interests: ['food', 'shopping'], tier: 'budget', glyph: '🍢' },
  { id: 'patong-beach-lunch', name: 'Beachfront lunch on Patong', category: 'Food', area: 'Patong', description: 'A simple grilled plate eaten at a table with your feet almost in the sand.', duration: 60, cost: 400, price: '฿280', interests: ['food', 'beaches'], meal: 'lunch', glyph: '🍤' },

  // Beaches / nature
  { id: 'patong-beach-day', name: 'Patong Beach day', category: 'Nature', area: 'Patong', description: 'The island’s liveliest beach, with jet skis and beach chairs lined up the whole length of it.', duration: 180, cost: 0, price: 'Free', when: ['morning', 'afternoon'], interests: ['beaches'], tier: 'budget', glyph: '🏖️' },
  { id: 'kata-beach-surf', name: 'Kata Beach surf session', category: 'Nature', area: 'Kata', description: 'A quieter beach with a gentler learner-friendly break for part of the year, board rental available on the sand.', duration: 120, cost: 700, price: '฿480', when: ['morning'], interests: ['beaches', 'adventure'], glyph: '🏄' },
  { id: 'phi-phi-day-trip', name: 'Phi Phi Islands speedboat day', category: 'Nature', area: 'Phi Phi', description: 'A full day out to a cluster of limestone islands, snorkelling stops and a beach landing built into the route.', duration: 480, cost: 3300, price: '฿2,300', when: ['morning'], interests: ['beaches', 'adventure', 'photography'], travel: 60, glyph: '⛵' },
  { id: 'big-buddha-viewpoint', name: 'Big Buddha hilltop viewpoint', category: 'Culture', area: 'Chalong', description: 'A white marble figure set on a hilltop with a wide view over the southern half of the island.', duration: 75, cost: 0, price: 'Free', interests: ['culture', 'photography'], tier: 'budget', glyph: '🙏' },

  // Culture
  { id: 'phuket-old-town-walk', name: 'Phuket Old Town shophouse walk', category: 'Culture', area: 'Phuket Town', description: 'Streets of restored Sino-Portuguese façades in pastel colour, with murals worked into several side alleys.', duration: 90, cost: 0, price: 'Free', interests: ['culture', 'photography'], tags: ['history'], tier: 'budget' },
  { id: 'wat-chalong', name: 'Wat Chalong temple grounds', category: 'Culture', area: 'Chalong', description: 'The island’s most visited temple complex, gold-topped stupas rising above the surrounding treeline.', duration: 60, cost: 0, price: 'Free', interests: ['culture'], tier: 'budget', glyph: '🛕' },

  // Nightlife
  { id: 'bangla-road-night', name: 'Bangla Road at night', category: 'Nightlife', area: 'Patong', description: 'A closed-off strip of bars, music, and neon that runs the length of a single busy block.', duration: 120, cost: 550, price: '฿380', when: ['evening'], interests: ['nightlife'], tier: 'budget', glyph: '🍹' },
  { id: 'phuket-beach-club-sunset', name: 'Beach club sunset', category: 'Nightlife', area: 'Kata', description: 'Loungers on the sand and a cocktail menu built entirely around the hour the sun goes down.', duration: 120, cost: 900, price: '฿620', when: ['evening'], interests: ['nightlife', 'beaches'], glyph: '🌅' },
])

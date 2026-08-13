import { make } from './shared'

export const chiangMai = make('chiang-mai', [
  // Food
  { id: 'khao-soi-breakfast', name: 'Khao soi at a family-run room', category: 'Food', area: 'Old City', description: 'A curry noodle soup topped with a crisp fried tangle, served at a room that has clearly made nothing else for years.', duration: 40, cost: 90, price: '฿60', when: ['morning'], interests: ['food'], tier: 'budget', meal: 'breakfast', glyph: '🍜' },
  { id: 'sunday-walking-street', name: 'Sunday walking street stalls', category: 'Food', area: 'Old City', description: 'A closed-off road of food carts and craft stalls that only appears one evening a week, filling the whole length of the old town.', duration: 120, cost: 350, price: '฿240', when: ['evening'], interests: ['food', 'shopping'], tier: 'budget', glyph: '🥟' },
  { id: 'khantoke-dinner', name: 'Khantoke set dinner', category: 'Food', area: 'Old City', description: 'A low-table northern set meal eaten seated on the floor, usually paired with a short traditional dance performance.', duration: 120, cost: 1100, price: '฿750', when: ['evening'], interests: ['food', 'culture'], meal: 'dinner', glyph: '🍛' },
  { id: 'nimman-cafes', name: 'Nimmanhaemin café hop', category: 'Food', area: 'Nimman', description: 'A student-and-design district of independent coffee roasters, each with its own small-batch reason to stop.', duration: 90, cost: 300, price: '฿210', when: ['morning', 'afternoon'], interests: ['cafes', 'food'], tier: 'budget', glyph: '☕' },
  { id: 'larb-kua-lunch', name: 'Larb kua at a northern lunch room', category: 'Food', area: 'Old City', description: 'Minced meat fried with a dry roasted-spice paste, served with sticky rice and a plate of raw herbs on the side.', duration: 45, cost: 130, price: '฿90', interests: ['food'], tier: 'budget', meal: 'lunch', glyph: '🌶️' },

  // Culture
  { id: 'doi-suthep-temple', name: 'Wat Phra That Doi Suthep', category: 'Culture', area: 'Doi Suthep', description: 'A gold-topped hillside temple reached by a long naga-flanked stairway, with a wide view back over the valley from the terrace.', duration: 120, cost: 400, price: '฿280', when: ['morning'], interests: ['culture', 'photography'], tags: ['history'], travel: 40, glyph: '🛕' },
  { id: 'old-city-temples', name: 'Old City temple walk', category: 'Culture', area: 'Old City', description: 'A loop past several walled temple compounds within the old moat, few of them charging for entry.', duration: 120, cost: 0, price: 'Free', interests: ['culture', 'history'], tags: ['photography'], tier: 'budget' },
  { id: 'elephant-sanctuary', name: 'Ethical elephant sanctuary visit', category: 'Nature', area: 'Mae Wang', description: 'A no-riding sanctuary where the day is built around feeding and walking with the herd rather than performances.', duration: 300, cost: 2600, price: '฿1,800', when: ['morning'], interests: ['nature', 'adventure'], travel: 60, glyph: '🐘' },

  // Nature / adventure
  { id: 'doi-inthanon', name: 'Doi Inthanon national park day', category: 'Nature', area: 'Doi Inthanon', description: 'A day trip to the country’s highest point, waterfalls and a cooler misted forest trail along the way.', duration: 420, cost: 2200, price: '฿1,500', when: ['morning'], interests: ['nature', 'adventure'], tags: ['photography'], travel: 90, glyph: '⛰️' },
  { id: 'mae-kampong-village', name: 'Mae Kampong hillside village', category: 'Nature', area: 'Mae Kampong', description: 'A small coffee-growing village strung along a stream, connected by wooden walkways between the houses.', duration: 240, cost: 1300, price: '฿900', interests: ['nature', 'culture'], travel: 60, glyph: '🌿' },

  // Shopping
  { id: 'night-bazaar', name: 'Chiang Mai Night Bazaar', category: 'Shopping', area: 'Night Bazaar', description: 'A permanent night market of crafts and clothing spread across several buildings and side lanes.', duration: 120, cost: 700, price: '฿480', when: ['evening'], interests: ['shopping'], tier: 'budget' },
  { id: 'saturday-walking-street', name: 'Saturday walking street market', category: 'Shopping', area: 'Wua Lai', description: 'The southern counterpart to the Sunday market, silverwork and handicrafts along a single closed-off road.', duration: 120, cost: 550, price: '฿380', when: ['evening'], interests: ['shopping', 'food'], tier: 'budget' },

  // Nightlife
  { id: 'riverside-bars-cm', name: 'Ping River bar terrace', category: 'Nightlife', area: 'Riverside', description: 'A row of restaurants and bars along the river with live music some nights and quiet conversation on others.', duration: 120, cost: 700, price: '฿480', when: ['evening'], interests: ['nightlife'], glyph: '🎸' },
])

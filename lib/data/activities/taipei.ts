import { make } from './shared'

export const taipei = make('taipei', [
  // Food
  { id: 'breakfast-shop', name: 'Danbing at a corner breakfast shop', category: 'Food', area: 'Zhongshan', description: 'A thin egg pancake rolled around scallion bread, cooked on a flat griddle and handed over still steaming.', duration: 25, cost: 70, price: 'NT$50', when: ['morning'], interests: ['food'], tier: 'budget', meal: 'breakfast', glyph: '🥞' },
  { id: 'beef-noodle-soup', name: 'Beef noodle soup counter', category: 'Food', area: 'Yongkang', description: 'A slow-braised broth over hand-pulled noodles, at a room that has plainly been refining the recipe for a long time.', duration: 45, cost: 260, price: 'NT$180', interests: ['food'], meal: 'lunch', glyph: '🍜' },
  { id: 'shilin-night-market', name: 'Shilin Night Market stalls', category: 'Food', area: 'Shilin', description: 'A dense grid of food stalls and games, best worked through by ordering small portions from several stands.', duration: 120, cost: 550, price: 'NT$400', when: ['evening'], interests: ['food', 'nightlife'], tier: 'budget', meal: 'dinner', glyph: '🍡' },
  { id: 'xiaolongbao-dinner', name: 'Xiaolongbao steamer dinner', category: 'Food', area: 'Xinyi', description: 'Soup dumplings folded to order behind a glass wall, best eaten the moment they land while still scalding inside.', duration: 60, cost: 700, price: 'NT$500', when: ['evening'], interests: ['food'], meal: 'dinner', glyph: '🥟' },
  { id: 'bubble-tea-stand', name: 'Bubble tea from a stand', category: 'Food', area: 'Ximending', description: 'Shaken to order and sealed on the spot, from wherever has the longer queue.', duration: 15, cost: 80, price: 'NT$60', interests: ['food', 'cafes'], tier: 'budget', glyph: '🧋' },

  // Culture
  { id: 'longshan-temple', name: 'Longshan Temple incense hall', category: 'Culture', area: 'Wanhua', description: 'A busy working temple with carved stone pillars and a haze of incense that rarely clears.', duration: 60, cost: 0, price: 'Free', interests: ['culture', 'history'], tier: 'budget', glyph: '🏮' },
  { id: 'chiang-kai-shek-memorial', name: 'Liberty Square and memorial hall', category: 'Culture', area: 'Zhongzheng', description: 'A wide plaza flanked by a concert hall and opera house, with a changing-of-the-guard ceremony inside the memorial itself.', duration: 90, cost: 0, price: 'Free', interests: ['culture', 'history'], tags: ['photography'], tier: 'budget' },
  { id: 'beitou-hot-springs', name: 'Beitou public hot spring bath', category: 'Culture', area: 'Beitou', description: 'A geothermal valley of public and private bathhouses, steam rising from a stream that runs straight through the middle of the district.', duration: 120, cost: 220, price: 'NT$160', when: ['afternoon'], interests: ['culture'], tier: 'budget', travel: 35, glyph: '♨️' },
  { id: 'jiufen-day-trip', name: 'Jiufen hillside lanes', category: 'Culture', area: 'Jiufen', description: 'A former mining town of narrow stepped lanes and red lantern-lit teahouses looking out over the coast.', duration: 240, cost: 700, price: 'NT$500', interests: ['culture', 'photography'], travel: 60, glyph: '🏮' },

  // Photography
  { id: 'taipei-101-deck', name: 'Taipei 101 observation deck', category: 'Photography', area: 'Xinyi', description: 'A high indoor deck looking down over the Xinyi skyline, with a massive tuned mass damper visible through the glass on one floor.', duration: 75, cost: 750, price: 'NT$600', when: ['evening'], interests: ['photography'], glyph: '🏙️' },
  { id: 'elephant-mountain', name: 'Elephant Mountain sunset climb', category: 'Photography', area: 'Xinyi', description: 'A short, steep set of steps up a wooded hillside, ending at a rock ledge framing the tower skyline exactly right.', duration: 90, cost: 0, price: 'Free', when: ['evening'], interests: ['photography', 'adventure'], tier: 'budget', glyph: '⛰️' },

  // Shopping / nightlife
  { id: 'ximending-shopping', name: 'Ximending pedestrian streets', category: 'Shopping', area: 'Ximending', description: 'A car-free grid of youth fashion, arcades, and record shops, loudest in the evening.', duration: 120, cost: 1500, price: 'NT$1,050', when: ['afternoon', 'evening'], interests: ['shopping'], tier: 'budget' },
  { id: 'raohe-night-market', name: 'Raohe Street Night Market', category: 'Nightlife', area: 'Songshan', description: 'A single long market street entered through a temple gate, food stalls the whole way down.', duration: 90, cost: 400, price: 'NT$290', when: ['evening'], interests: ['nightlife', 'food'], tier: 'budget', glyph: '🏮' },
])

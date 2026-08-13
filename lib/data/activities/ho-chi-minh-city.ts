import { make } from './shared'

export const hoChiMinhCity = make('ho-chi-minh-city', [
  // Food
  { id: 'pho-breakfast-hcmc', name: 'Phở at a District 1 corner', category: 'Food', area: 'District 1', description: 'A southern-style bowl, sweeter than the northern version, with a plate of herbs and sprouts added at the table.', duration: 30, cost: 100, price: '28,000₫', when: ['morning'], interests: ['food'], tier: 'budget', meal: 'breakfast', glyph: '🍜' },
  { id: 'banh-mi-hcmc', name: 'Bánh mì from a District 3 cart', category: 'Food', area: 'District 3', description: 'Pâté, pickled vegetable, and chilli packed into a crackling baguette, wrapped and handed over in seconds.', duration: 20, cost: 55, price: '15,000₫', interests: ['food'], tier: 'budget', meal: 'lunch', glyph: '🥖' },
  { id: 'com-tam-lunch', name: 'Cơm tấm plate lunch', category: 'Food', area: 'District 1', description: 'Broken rice with grilled pork and a fried egg, served on a metal tray at a room built for turnover, not lingering.', duration: 40, cost: 130, price: '35,000₫', interests: ['food'], tier: 'budget', meal: 'lunch', glyph: '🍚' },
  { id: 'rooftop-dinner-hcmc', name: 'Rooftop dinner over District 1', category: 'Food', area: 'District 1', description: 'A high floor with the skyline laid out past the railing, timed so the last course lands after the light goes.', duration: 120, cost: 2600, price: '700,000₫', when: ['evening'], interests: ['food'], tier: 'premium', meal: 'dinner' },
  { id: 'hu-tieu-counter', name: 'Hủ tiếu noodle counter', category: 'Food', area: 'District 5', description: 'Clear broth over rice noodles and pork, at a counter run by the same family for as long as anyone nearby remembers.', duration: 40, cost: 95, price: '26,000₫', interests: ['food'], tier: 'budget', meal: 'lunch', glyph: '🍲' },
  { id: 'bia-hoi-hcmc', name: 'Sidewalk beer corner', category: 'Food', area: 'District 1', description: 'Low stools on the pavement, a bucket of ice for the bottles, and grilled skewers passed table to table.', duration: 90, cost: 150, price: '40,000₫', when: ['evening'], interests: ['food', 'nightlife'], tier: 'budget', meal: 'dinner', glyph: '🍺' },

  // Culture
  { id: 'ben-thanh-market', name: 'Bến Thành Market', category: 'Culture', area: 'District 1', description: 'A market hall under a clock-towered roof, textiles and produce on one side, a food court on the other that runs well past dark.', duration: 90, cost: 0, price: 'Free entry', interests: ['culture', 'shopping'], tags: ['photography'], tier: 'budget', glyph: '🏛️' },
  { id: 'war-remnants-museum', name: 'War Remnants Museum', category: 'Culture', area: 'District 3', description: 'Exhibits documenting the conflict from the country’s own perspective, heavier than most museum visits and worth planning quiet time around.', duration: 120, cost: 150, price: '40,000₫', interests: ['culture', 'history'], tier: 'budget' },
  { id: 'notre-dame-post-office', name: 'Cathedral and Central Post Office walk', category: 'Culture', area: 'District 1', description: 'A red-brick cathedral facing a colonial-era post hall, both worked into most tourist maps of the district for good reason.', duration: 45, cost: 0, price: 'Free', interests: ['culture', 'history'], tags: ['photography'], tier: 'budget' },
  { id: 'cu-chi-tunnels', name: 'Cu Chi tunnel network', category: 'Culture', area: 'Cu Chi', description: 'A preserved section of underground tunnel you can crawl through yourself, alongside displays explaining how the wider network worked.', duration: 240, cost: 700, price: '190,000₫', when: ['morning'], interests: ['culture', 'history'], tags: ['adventure'], travel: 75, glyph: '⛏️' },

  // Photography / nature
  { id: 'bitexco-skydeck', name: 'Bitexco Financial Tower skydeck', category: 'Photography', area: 'District 1', description: 'An observation floor near the top of one of the taller buildings in the district, with the river bending away below.', duration: 60, cost: 480, price: '130,000₫', when: ['evening'], interests: ['photography'], glyph: '🌇' },
  { id: 'saigon-riverside-walk', name: 'Saigon River promenade', category: 'Nature', area: 'District 1', description: 'A paved riverside walk with barges passing slowly and the District 1 skyline lit up across the water by evening.', duration: 60, cost: 0, price: 'Free', when: ['evening'], interests: ['nature', 'photography'], tier: 'budget' },

  // Shopping
  { id: 'dong-khoi-shopping', name: 'Đồng Khởi boutique street', category: 'Shopping', area: 'District 1', description: 'Flagship stores and tailoring shops along the district’s most polished street, with side lanes worth ducking into.', duration: 120, cost: 2600, price: '700,000₫', when: ['afternoon'], interests: ['shopping'] },

  // Nightlife
  { id: 'bui-vien-strip', name: 'Bùi Viện walking street', category: 'Nightlife', area: 'District 1', description: 'A pedestrianised strip of bars and street food carts that gets progressively louder toward midnight.', duration: 120, cost: 400, price: '110,000₫', when: ['evening'], interests: ['nightlife'], tier: 'budget', glyph: '🍹' },
])

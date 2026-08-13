import { make } from './shared'

export const kualaLumpur = make('kuala-lumpur', [
  // Food
  { id: 'nasi-lemak-breakfast', name: 'Nasi lemak from a street stall', category: 'Food', area: 'Bukit Bintang', description: 'Coconut rice with sambal, egg, and peanuts wrapped in banana leaf, sold from a cart that sells little else and needs to.', duration: 25, cost: 80, price: 'RM 6', when: ['morning'], interests: ['food'], tier: 'budget', meal: 'breakfast', glyph: '🍚' },
  { id: 'jalan-alor-dinner', name: 'Jalan Alor street food lane', category: 'Food', area: 'Bukit Bintang', description: 'A closed-to-traffic food street of grills and woks set up on the kerb, tables spilling across the road by evening.', duration: 120, cost: 550, price: 'RM 45', when: ['evening'], interests: ['food', 'nightlife'], tier: 'budget', meal: 'dinner', glyph: '🍢' },
  { id: 'petaling-street-lunch', name: 'Petaling Street hawker lunch', category: 'Food', area: 'Chinatown', description: 'A covered market street of noodle and rice stalls, liveliest around midday with office workers from the surrounding blocks.', duration: 60, cost: 260, price: 'RM 22', interests: ['food'], tier: 'budget', meal: 'lunch', glyph: '🍜' },
  { id: 'banana-leaf-rice', name: 'Banana leaf rice lunch', category: 'Food', area: 'Brickfields', description: 'Rice and curries served directly onto a banana leaf, refilled without being asked until you fold the leaf to signal you are done.', duration: 45, cost: 220, price: 'RM 18', interests: ['food'], tier: 'budget', meal: 'lunch', glyph: '🍛' },
  { id: 'rooftop-kl-dinner', name: 'Rooftop dinner facing the towers', category: 'Food', area: 'KLCC', description: 'A high terrace with the twin towers lit up directly across the skyline, timed for the transition into evening.', duration: 120, cost: 2600, price: 'RM 220', when: ['evening'], interests: ['food'], tier: 'premium', meal: 'dinner' },

  // Culture
  { id: 'batu-caves', name: 'Batu Caves limestone temple', category: 'Culture', area: 'Batu Caves', description: 'A cave shrine reached by a long, steep, brightly painted stairway, macaques working the railings the whole way up.', duration: 150, cost: 0, price: 'Free', when: ['morning'], interests: ['culture', 'adventure'], tags: ['photography'], travel: 40, glyph: '🕍' },
  { id: 'merdeka-square', name: 'Merdeka Square and old colonial quarter', category: 'Culture', area: 'City Centre', description: 'A wide former cricket field ringed by colonial-era government buildings with distinctive copper domes.', duration: 60, cost: 0, price: 'Free', interests: ['culture', 'history'], tags: ['photography'], tier: 'budget' },
  { id: 'central-market-kl', name: 'Central Market craft stalls', category: 'Culture', area: 'Chinatown', description: 'An Art Deco market hall converted into batik, craft, and souvenir stalls, cooler inside than the street outside.', duration: 75, cost: 400, price: 'RM 34', interests: ['culture', 'shopping'], tier: 'budget' },
  { id: 'thean-hou-temple', name: 'Thean Hou hilltop temple', category: 'Culture', area: 'Robson Heights', description: 'A multi-tiered temple on a hill above the city, lanterns strung between the eaves and a wide terrace for the skyline view.', duration: 60, cost: 0, price: 'Free', interests: ['culture', 'photography'], tier: 'budget', travel: 25, glyph: '🏮' },

  // Photography / nature
  { id: 'petronas-park', name: 'KLCC Park and the twin towers', category: 'Photography', area: 'KLCC', description: 'A landscaped park at the base of the towers, with a fountain show timed for the evening and a clear framed view straight up.', duration: 90, cost: 0, price: 'Free', when: ['evening'], interests: ['photography', 'nature'], tier: 'budget', glyph: '🌆' },
  { id: 'kl-tower-deck', name: 'KL Tower observation deck', category: 'Photography', area: 'Bukit Nanas', description: 'A tower rising from a patch of forest reserve inside the city, with a deck looking back at the taller towers across town.', duration: 60, cost: 350, price: 'RM 30', when: ['evening'], interests: ['photography'], glyph: '🗼' },

  // Shopping / nightlife
  { id: 'bukit-bintang-malls', name: 'Bukit Bintang mall run', category: 'Shopping', area: 'Bukit Bintang', description: 'Connected malls and department stores along the district’s main strip, air-conditioned door to door.', duration: 150, cost: 1800, price: 'RM 150', when: ['afternoon'], interests: ['shopping'] },
  { id: 'changkat-bar-street', name: 'Changkat Bukit Bintang bar street', category: 'Nightlife', area: 'Bukit Bintang', description: 'A sloped street of open-fronted bars, tables pushed out onto the pavement by mid-evening.', duration: 120, cost: 900, price: 'RM 75', when: ['evening'], interests: ['nightlife'], glyph: '🍹' },
])

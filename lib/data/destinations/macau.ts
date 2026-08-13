import type { Destination } from '@/lib/types'
import { UNSOURCED } from './shared'

export const macau: Destination[] = [
  {
    id: 'macau',
    name: 'Macau',
    country: 'Macau',
    countryId: 'macau',
    code: 'MO',
    region: 'East Asia',
    coords: '22.1987° N, 113.5439° E',
    blurb: 'Portuguese façades and casino skylines within the same short walk.',
    season: 'Best October – December',
    tint: '#6b4a1d',
    image:
      'https://upload.wikimedia.org/wikipedia/commons/thumb/f/fc/%E5%A4%A7%E4%B8%89%E5%B7%B4%E7%89%8C%E5%9D%8A.jpg/3840px-%E5%A4%A7%E4%B8%89%E5%B7%B4%E7%89%8C%E5%9D%8A.jpg',
    imageCredit: {
      sourceName: "Wikipedia — Ruins of Saint Paul's",
      sourceUrl: 'https://en.wikipedia.org/wiki/Ruins_of_Saint_Paul%27s',
    },
    gateway: {
      airport: 'Macau International',
      arrivalArea: 'Historic Centre',
      transferMinutes: 25,
      transferLabel: 'Taxi into the Historic Centre',
      transferCost: 300,
      arrivalTime: '14:25',
      departureTime: '17:55',
    },
    costIndex: 0.85,
    verification: UNSOURCED,
  },
]

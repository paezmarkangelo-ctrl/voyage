import type { Destination } from '@/lib/types'
import { UNSOURCED } from './shared'

export const taiwan: Destination[] = [
  {
    id: 'taipei',
    name: 'Taipei',
    country: 'Taiwan',
    countryId: 'taiwan',
    code: 'TW',
    region: 'East Asia',
    coords: '25.0330° N, 121.5654° E',
    blurb: 'Night markets, hot spring baths, and a skyline you can hike above before breakfast.',
    season: 'Best October – December, March – April',
    tint: '#173f49',
    image: 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/ea/Taipei_Skyline_2022.06.29.jpg/3840px-Taipei_Skyline_2022.06.29.jpg',
    imageCredit: { sourceName: 'Wikipedia — Taipei', sourceUrl: 'https://en.wikipedia.org/wiki/Taipei' },
    gateway: {
      airport: 'Taiwan Taoyuan International',
      arrivalArea: 'Ximending',
      transferMinutes: 55,
      transferLabel: 'Airport MRT into Ximending',
      transferCost: 550,
      arrivalTime: '14:10',
      departureTime: '17:35',
    },
    costIndex: 0.6,
    verification: UNSOURCED,
  },
]

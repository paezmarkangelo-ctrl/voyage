import type { Destination } from '@/lib/types'
import { UNSOURCED } from './shared'

export const hongKong: Destination[] = [
  {
    id: 'hong-kong',
    name: 'Hong Kong',
    country: 'Hong Kong',
    countryId: 'hong-kong',
    code: 'HK',
    region: 'East Asia',
    coords: '22.3193° N, 114.1694° E',
    blurb: 'A harbour city stacked vertically, where a tram, a ferry, and a peak are all within reach of one day.',
    season: 'Best October – December',
    tint: '#173f49',
    image: 'https://upload.wikimedia.org/wikipedia/commons/7/7d/High_West_and_Victoria_Peak_from_Victoria_Gap_%28crop1%29.jpg',
    imageCredit: { sourceName: 'Wikipedia — Victoria Peak', sourceUrl: 'https://en.wikipedia.org/wiki/Victoria_Peak' },
    gateway: {
      airport: 'Hong Kong International',
      arrivalArea: 'Tsim Sha Tsui',
      transferMinutes: 45,
      transferLabel: 'Airport Express and MTR into Tsim Sha Tsui',
      transferCost: 850,
      arrivalTime: '14:20',
      departureTime: '17:50',
    },
    costIndex: 1,
    verification: UNSOURCED,
  },
]

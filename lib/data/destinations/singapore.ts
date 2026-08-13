import type { Destination } from '@/lib/types'
import { UNSOURCED } from './shared'

export const singapore: Destination[] = [
  {
    id: 'singapore',
    name: 'Singapore',
    country: 'Singapore',
    countryId: 'singapore',
    code: 'SG',
    region: 'Southeast Asia',
    coords: '1.3521° N, 103.8198° E',
    blurb: 'A city-state where the hawker centre and the rooftop bar are ten minutes apart by MRT.',
    season: 'Year-round, driest February – April',
    tint: '#39705f',
    image: 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c7/Marina_Bay_Sands_%28I%29.jpg/3840px-Marina_Bay_Sands_%28I%29.jpg',
    imageCredit: {
      sourceName: 'Wikipedia — Marina Bay Sands',
      sourceUrl: 'https://en.wikipedia.org/wiki/Marina_Bay_Sands',
    },
    gateway: {
      airport: 'Changi',
      arrivalArea: 'Marina Bay',
      transferMinutes: 35,
      transferLabel: 'MRT into Marina Bay',
      transferCost: 400,
      arrivalTime: '14:30',
      departureTime: '18:00',
    },
    costIndex: 1.1,
    verification: UNSOURCED,
  },
]

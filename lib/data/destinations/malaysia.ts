import type { Destination } from '@/lib/types'
import { UNSOURCED } from './shared'

export const malaysia: Destination[] = [
  {
    id: 'kuala-lumpur',
    name: 'Kuala Lumpur',
    country: 'Malaysia',
    countryId: 'malaysia',
    code: 'MY',
    region: 'Southeast Asia',
    coords: '3.1390° N, 101.6869° E',
    blurb: 'Twin towers over one skyline, limestone temple caves over another, forty minutes apart by train.',
    season: 'Year-round, driest June – August',
    tint: '#2a3f4d',
    image:
      'https://upload.wikimedia.org/wikipedia/commons/thumb/1/1a/Bukit_Bintang_junction_in_2024_2.jpg/3840px-Bukit_Bintang_junction_in_2024_2.jpg',
    imageCredit: {
      sourceName: 'Wikipedia — Kuala Lumpur',
      sourceUrl: 'https://en.wikipedia.org/wiki/Kuala_Lumpur',
    },
    gateway: {
      airport: 'Kuala Lumpur International',
      arrivalArea: 'KLCC',
      transferMinutes: 35,
      transferLabel: 'KLIA Ekspres into KL Sentral, then transfer to KLCC',
      transferCost: 400,
      arrivalTime: '14:20',
      departureTime: '17:50',
    },
    costIndex: 0.5,
    verification: UNSOURCED,
  },
]

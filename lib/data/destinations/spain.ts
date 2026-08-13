import type { Destination } from '@/lib/types'
import { UNSOURCED } from './shared'

export const spain: Destination[] = [
  {
    id: 'barcelona',
    name: 'Barcelona',
    country: 'Spain',
    countryId: 'spain',
    code: 'ES',
    region: 'Europe',
    coords: '41.3874° N, 2.1686° E',
    blurb: 'Gothic alleys open onto the Mediterranean without warning.',
    season: 'Best May – June',
    tint: '#6b4a1d',
    image: 'https://upload.wikimedia.org/wikipedia/commons/e/ef/SF_maig_2_cropped.jpg',
    imageCredit: {
      sourceName: 'Wikipedia — Sagrada Família',
      sourceUrl: 'https://en.wikipedia.org/wiki/Sagrada_Fam%C3%ADlia',
    },
    gateway: {
      airport: 'Josep Tarradellas El Prat',
      arrivalArea: 'Gòtic',
      transferMinutes: 40,
      transferLabel: 'Airport bus to Plaça Catalunya',
      transferCost: 400,
      arrivalTime: '13:20',
      departureTime: '17:00',
    },
    costIndex: 0.85,
    verification: UNSOURCED,
  },
]

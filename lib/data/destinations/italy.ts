import type { Destination } from '@/lib/types'
import { UNSOURCED } from './shared'

export const italy: Destination[] = [
  {
    id: 'amalfi',
    name: 'Amalfi Coast',
    country: 'Italy',
    countryId: 'italy',
    code: 'IT',
    region: 'Europe',
    coords: '40.6333° N, 14.6029° E',
    blurb: 'Cliffside towns stacked like plates, reached by ferry and switchback.',
    season: 'Best May – September',
    tint: '#1d5a5f',
    image:
      'https://upload.wikimedia.org/wikipedia/commons/thumb/3/3d/Amalfi_Coast_%28Italy%2C_October_2020%29_-_75_%2850558355441%29.jpg/3840px-Amalfi_Coast_%28Italy%2C_October_2020%29_-_75_%2850558355441%29.jpg',
    imageCredit: {
      sourceName: 'Wikipedia — Amalfi Coast',
      sourceUrl: 'https://en.wikipedia.org/wiki/Amalfi_Coast',
    },
    gateway: {
      airport: 'Naples Capodichino',
      arrivalArea: 'Positano',
      transferMinutes: 105,
      transferLabel: 'Coach and ferry to Positano',
      transferCost: 1900,
      arrivalTime: '13:00',
      departureTime: '16:00',
    },
    costIndex: 1.05,
    verification: UNSOURCED,
  },
]

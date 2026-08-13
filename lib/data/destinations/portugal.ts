import type { Destination } from '@/lib/types'
import { UNSOURCED } from './shared'

export const portugal: Destination[] = [
  {
    id: 'lisbon',
    name: 'Lisbon',
    country: 'Portugal',
    countryId: 'portugal',
    code: 'PT',
    region: 'Europe',
    coords: '38.7223° N, 9.1393° W',
    blurb: 'Steep hills, tiled façades, and the light photographers move here for.',
    season: 'Best March – May',
    tint: '#7a5216',
    image: 'https://upload.wikimedia.org/wikipedia/commons/f/f2/Lisboa_-_Portugal_%2852597836992%29.jpg',
    imageCredit: { sourceName: 'Wikipedia — Lisbon', sourceUrl: 'https://en.wikipedia.org/wiki/Lisbon' },
    gateway: {
      airport: 'Humberto Delgado',
      arrivalArea: 'Baixa',
      transferMinutes: 30,
      transferLabel: 'Metro to Baixa-Chiado',
      transferCost: 200,
      arrivalTime: '12:15',
      departureTime: '16:45',
    },
    costIndex: 0.75,
    verification: UNSOURCED,
  },
]

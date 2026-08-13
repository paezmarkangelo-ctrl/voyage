import type { Destination } from '@/lib/types'
import { UNSOURCED } from './shared'

export const indonesia: Destination[] = [
  {
    id: 'bali',
    name: 'Bali',
    country: 'Indonesia',
    countryId: 'indonesia',
    code: 'ID',
    region: 'Southeast Asia',
    coords: '8.4095° S, 115.1889° E',
    blurb: 'Rice terraces before nine, surf by four, offerings on every doorstep.',
    season: 'Best April – October',
    tint: '#39705f',
    image:
      'https://upload.wikimedia.org/wikipedia/commons/thumb/5/57/Pura_Luhur_Uluwatu_2017-08-17_%2834%29.jpg/3840px-Pura_Luhur_Uluwatu_2017-08-17_%2834%29.jpg',
    imageCredit: {
      sourceName: 'Wikipedia — Uluwatu Temple',
      sourceUrl: 'https://en.wikipedia.org/wiki/Uluwatu_Temple',
    },
    gateway: {
      airport: 'Ngurah Rai International',
      arrivalArea: 'Canggu',
      transferMinutes: 70,
      transferLabel: 'Private transfer to Canggu',
      transferCost: 700,
      arrivalTime: '13:45',
      departureTime: '18:00',
    },
    costIndex: 0.55,
    verification: UNSOURCED,
  },
]

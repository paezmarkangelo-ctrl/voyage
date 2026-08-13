import type { Destination } from '@/lib/types'
import { UNSOURCED } from './shared'

export const france: Destination[] = [
  {
    id: 'paris',
    name: 'Paris',
    country: 'France',
    countryId: 'france',
    code: 'FR',
    region: 'Europe',
    coords: '48.8566° N, 2.3522° E',
    blurb: 'A city that rewards walking further than you planned to.',
    season: 'Best April – June',
    tint: '#2a3f4d',
    image:
      'https://upload.wikimedia.org/wikipedia/commons/thumb/4/4b/La_Tour_Eiffel_vue_de_la_Tour_Saint-Jacques%2C_Paris_ao%C3%BBt_2014_%282%29.jpg/3840px-La_Tour_Eiffel_vue_de_la_Tour_Saint-Jacques%2C_Paris_ao%C3%BBt_2014_%282%29.jpg',
    imageCredit: { sourceName: 'Wikipedia — Paris', sourceUrl: 'https://en.wikipedia.org/wiki/Paris' },
    gateway: {
      airport: 'Charles de Gaulle',
      arrivalArea: 'Le Marais',
      transferMinutes: 55,
      transferLabel: 'Airport train into the centre',
      transferCost: 700,
      arrivalTime: '12:40',
      departureTime: '16:30',
    },
    costIndex: 1.05,
    verification: UNSOURCED,
  },
]

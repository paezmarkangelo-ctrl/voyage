import type { Destination } from '@/lib/types'
import { UNSOURCED } from './shared'

export const usa: Destination[] = [
  {
    id: 'new-york',
    name: 'New York',
    country: 'United States',
    countryId: 'united-states',
    code: 'US',
    region: 'North America',
    coords: '40.7128° N, 74.0060° W',
    blurb: 'Every borough with its own appetite, and a subway that never quite sleeps.',
    season: 'Best September – November',
    tint: '#0c2129',
    image:
      'https://upload.wikimedia.org/wikipedia/commons/thumb/7/7a/View_of_Empire_State_Building_from_Rockefeller_Center_New_York_City_dllu_%28cropped%29.jpg/3840px-View_of_Empire_State_Building_from_Rockefeller_Center_New_York_City_dllu_%28cropped%29.jpg',
    imageCredit: { sourceName: 'Wikipedia — Manhattan', sourceUrl: 'https://en.wikipedia.org/wiki/Manhattan' },
    gateway: {
      airport: 'John F. Kennedy',
      arrivalArea: 'Midtown',
      transferMinutes: 65,
      transferLabel: 'Airport train and subway to Midtown',
      transferCost: 650,
      arrivalTime: '15:10',
      departureTime: '18:20',
    },
    costIndex: 1.25,
    verification: UNSOURCED,
  },
]

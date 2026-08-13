import type { Trip } from '@/lib/types'
import { plate } from '@/lib/format'

/** Saved trips shown at /trips. Phase 2 reads these from storage. */
export const savedTrips: Trip[] = [
  {
    id: 'japan-adventure',
    title: 'Japan Adventure',
    cities: ['Tokyo', 'Kawaguchiko', 'Kyoto', 'Osaka'],
    country: 'Japan',
    days: 7,
    dateRange: 'September 14–21',
    travelers: 2,
    budget: '₱43,500',
    interests: ['Food', 'Culture', 'Photography'],
    style: 'balanced',
    tint: '#12333d',
    image: plate(1600, 1000, '#12333d'),
    status: 'ready',
  },
  {
    id: 'italian-summer',
    title: 'Italian Summer',
    cities: ['Rome', 'Florence', 'Amalfi'],
    country: 'Italy',
    days: 10,
    dateRange: 'June 4–14',
    travelers: 4,
    budget: '₱96,000',
    interests: ['Food', 'History', 'Beaches'],
    style: 'relaxed',
    tint: '#6b4a1d',
    image: plate(1600, 1000, '#6b4a1d'),
    status: 'ready',
  },
  {
    id: 'bali-escape',
    title: 'Bali Escape',
    cities: ['Ubud', 'Canggu', 'Uluwatu'],
    country: 'Indonesia',
    days: 6,
    dateRange: 'March 12–18',
    travelers: 2,
    budget: '₱38,000',
    interests: ['Nature', 'Beaches', 'Cafés'],
    style: 'relaxed',
    tint: '#39705f',
    image: plate(1600, 1000, '#39705f'),
    status: 'ready',
  },
  {
    id: 'seoul-weekender',
    title: 'Seoul Weekender',
    cities: ['Seoul', 'Bukchon', 'Hongdae'],
    country: 'South Korea',
    days: 4,
    dateRange: 'November 7–11',
    travelers: 3,
    budget: '₱31,200',
    interests: ['Food', 'Shopping', 'Nightlife'],
    style: 'packed',
    tint: '#173f49',
    image: plate(1600, 1000, '#173f49'),
    status: 'draft',
  },
]

/** The compact preview rendered on the landing page. */
export const exampleTrip = {
  title: '7 Days in Japan',
  route: ['Tokyo', 'Kawaguchiko', 'Kyoto', 'Osaka'],
  legs: [
    { city: 'Tokyo', nights: 3, note: 'Markets, temples, neon' },
    { city: 'Kawaguchiko', nights: 1, note: 'Lake and mountain' },
    { city: 'Kyoto', nights: 2, note: 'Gardens and gates' },
    { city: 'Osaka', nights: 0, note: 'Send-off' },
  ],
  stats: [
    { value: '24', label: 'activities' },
    { value: '6', label: 'nights' },
    { value: '₱43,500', label: 'estimated' },
  ],
  interests: ['Food', 'Culture', 'Photography'],
}

export const howItWorks = [
  {
    step: 1,
    title: 'Tell us about your trip',
    body: 'Destination, dates, budget, travel style, and interests. Six questions, about two minutes.',
    detail: 'Six questions',
  },
  {
    step: 2,
    title: 'We build your itinerary',
    body: 'Voyage balances activities, travel time, budget, and your preferences into a day-by-day plan.',
    detail: 'Under a minute',
  },
  {
    step: 3,
    title: 'Make it yours',
    body: 'Swap activities, change the pace, and customise every day until the trip reads like yours.',
    detail: 'Edit anything',
  },
]

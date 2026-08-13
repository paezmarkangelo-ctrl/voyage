import type { Metadata } from 'next'
import { TripView } from '@/components/trip/TripView'

export const metadata: Metadata = {
  title: 'Your Japan Adventure',
  description:
    'A seven-day itinerary through Tokyo, Kawaguchiko, Kyoto, and Osaka.',
}

export default function TripPage() {
  return <TripView />
}

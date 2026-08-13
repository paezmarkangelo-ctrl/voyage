import type { Metadata } from 'next'
import { TripBuilder } from '@/components/builder/TripBuilder'

export const metadata: Metadata = {
  title: 'Plan your trip',
  description:
    'Six questions about your destination, dates, travellers, pace, interests, and budget.',
}

export default function PlanPage() {
  return <TripBuilder />
}

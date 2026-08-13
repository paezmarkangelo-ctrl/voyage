import { Hero } from '@/components/marketing/Hero'
import { HowItWorks } from '@/components/marketing/HowItWorks'
import { DestinationGrid } from '@/components/marketing/DestinationGrid'
import { ExampleTrip } from '@/components/marketing/ExampleTrip'
import { Personalization } from '@/components/marketing/Personalization'
import { FinalCta } from '@/components/marketing/FinalCta'

export default function HomePage() {
  return (
    <>
      <Hero />
      <HowItWorks />
      <DestinationGrid />
      <ExampleTrip />
      <Personalization />
      <FinalCta />
    </>
  )
}

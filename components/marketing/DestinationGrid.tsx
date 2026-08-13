import { featuredDestinations } from '@/lib/data/destinations'
import { DestinationCard } from './DestinationCard'
import { SectionHeading } from '@/components/ui/SectionHeading'
import { Reveal } from '@/components/ui/Reveal'
import { ButtonLink, Arrow } from '@/components/ui/Button'

/**
 * Deliberately uneven: two large plates over three, the way a magazine sets a
 * spread. A uniform card grid would read as a storefront.
 */
export function DestinationGrid() {
  const [first, second, ...rest] = featuredDestinations

  return (
    <section id="destinations" className="relative bg-ink-950 py-24 md:py-32 lg:py-40">
      <div className="horizon pointer-events-none absolute inset-0 opacity-70" />
      <div className="shell relative">
        <SectionHeading
          eyebrow="Featured destinations"
          title={
            <>
              Places worth
              <br className="hidden sm:block" /> the <span className="italic">flight</span>.
            </>
          }
          lead="Start from one of these or search for anywhere else. Every destination comes with its own set of local activities."
          aside={
            <ButtonLink href="/plan" variant="outline" size="md">
              Browse all destinations <Arrow />
            </ButtonLink>
          }
        />

        <div className="mt-16 grid gap-4 md:mt-20 md:grid-cols-12 md:gap-5">
          <Reveal className="md:col-span-7">
            <DestinationCard destination={first} scale="feature" />
          </Reveal>
          <Reveal delay={0.08} className="md:col-span-5">
            <DestinationCard destination={second} scale="feature" />
          </Reveal>
          {rest.map((destination, i) => (
            <Reveal key={destination.id} delay={0.08 * i} className="md:col-span-4">
              <DestinationCard destination={destination} />
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

import type { Metadata } from 'next'
import { Plus } from 'lucide-react'
import { savedTrips } from '@/lib/data/trips'
import { TripCard } from '@/components/trips/TripCard'
import { Reveal } from '@/components/ui/Reveal'
import { ButtonLink, Arrow } from '@/components/ui/Button'

export const metadata: Metadata = {
  title: 'My trips',
  description: 'Every itinerary you have built with Voyage.',
}

export default function TripsPage() {
  const totalDays = savedTrips.reduce((n, t) => n + t.days, 0)

  return (
    <div className="min-h-dvh bg-ink-950 pt-[4.5rem]">
      <div className="shell py-16 md:py-20">
        <div className="flex flex-col gap-8 border-b border-white/10 pb-12 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <Reveal>
              <p className="eyebrow text-gold-400">Saved</p>
            </Reveal>
            <Reveal delay={0.06}>
              <h1 className="display mt-5 text-[clamp(2.5rem,6vw,4.5rem)] text-paper-50">
                My trips
              </h1>
            </Reveal>
            <Reveal delay={0.12}>
              <p className="mt-5 max-w-lg text-[1.0625rem] leading-[1.7] text-haze-300">
                {savedTrips.length} itineraries, {totalDays} days of travel. Open
                one to keep editing, or start something new.
              </p>
            </Reveal>
          </div>

          <Reveal delay={0.18}>
            <ButtonLink href="/plan" size="lg">
              <Plus className="size-4" strokeWidth={2} />
              New trip <Arrow />
            </ButtonLink>
          </Reveal>
        </div>

        <ul className="mt-14 grid gap-5 md:grid-cols-2 md:gap-6">
          {savedTrips.map((trip, i) => (
            <Reveal as="li" key={trip.id} delay={(i % 2) * 0.08}>
              <TripCard trip={trip} />
            </Reveal>
          ))}
        </ul>

        {/* Empty-state affordance sits alongside the collection rather than
            replacing it — the "start another" action people actually want. */}
        <Reveal delay={0.1}>
          <div className="mt-6 flex flex-col items-center gap-5 rounded-[4px] border border-dashed border-white/15 px-6 py-14 text-center">
            <p className="display text-[1.75rem] text-paper-100">
              Somewhere else in mind?
            </p>
            <p className="max-w-sm text-[0.9375rem] leading-relaxed text-haze-400">
              Answer six questions and Voyage will build the next one around how
              you like to travel.
            </p>
            <ButtonLink href="/plan" variant="outline" size="md">
              Plan a new trip <Arrow />
            </ButtonLink>
          </div>
        </Reveal>
      </div>
    </div>
  )
}

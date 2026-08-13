import { exampleTrip } from '@/lib/data/trips'
import { JourneyRail } from '@/components/ui/JourneyRail'
import { PreferenceChip } from '@/components/ui/PreferenceChip'
import { Reveal } from '@/components/ui/Reveal'
import { SectionHeading } from '@/components/ui/SectionHeading'
import { ButtonLink, Arrow } from '@/components/ui/Button'

const glyphs: Record<string, string> = {
  Food: '🍜',
  Culture: '🏯',
  Photography: '📸',
}

export function ExampleTrip() {
  const stops = exampleTrip.legs.map((leg) => ({
    city: leg.city,
    note: leg.nights > 0 ? `${leg.nights} ${leg.nights === 1 ? 'night' : 'nights'}` : 'Departure',
  }))

  return (
    <section id="example" className="bg-paper-100 py-24 text-ink-900 md:py-32 lg:py-40">
      <div className="shell">
        <SectionHeading
          eyebrow="A trip Voyage built"
          tone="light"
          title={
            <>
              Seven days in <span className="italic">Japan</span>,
              <br className="hidden sm:block" /> planned in under a minute.
            </>
          }
          lead="This is what comes back: a routed, costed, day-by-day plan you can edit before you pack."
        />

        <Reveal delay={0.1}>
          <article className="lift-light mt-16 rounded-[4px] border border-ink-900/10 bg-paper-50 md:mt-20">
            <div className="flex flex-col gap-6 border-b border-ink-900/10 p-7 sm:flex-row sm:items-end sm:justify-between md:p-10">
              <div>
                <p className="eyebrow text-gold-600">Generated itinerary</p>
                <h3 className="display mt-4 text-[clamp(2rem,4vw,3rem)] text-ink-900">
                  {exampleTrip.title}
                </h3>
              </div>
              <p className="eyebrow text-ink-900/45">Sep 14 — Sep 21 · 2 travellers</p>
            </div>

            <div className="p-7 md:p-10">
              <JourneyRail stops={stops} tone="light" />

              <dl className="mt-12 grid grid-cols-1 gap-px overflow-hidden rounded-[3px] border border-ink-900/10 bg-ink-900/10 sm:grid-cols-3">
                {exampleTrip.stats.map((stat) => (
                  <div key={stat.label} className="bg-paper-50 px-6 py-7">
                    <dt className="eyebrow text-ink-900/45">{stat.label}</dt>
                    <dd className="display mt-3 text-[2.25rem] text-ink-900">{stat.value}</dd>
                  </div>
                ))}
              </dl>

              <div className="mt-10 flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap gap-2">
                  {exampleTrip.interests.map((interest) => (
                    <PreferenceChip
                      key={interest}
                      label={interest}
                      glyph={glyphs[interest]}
                      tone="light"
                      size="sm"
                      readOnly
                    />
                  ))}
                </div>
                <ButtonLink href="/trip" variant="ghostLight" size="md">
                  See example trip <Arrow />
                </ButtonLink>
              </div>
            </div>
          </article>
        </Reveal>
      </div>
    </section>
  )
}

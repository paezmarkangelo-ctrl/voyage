import { interests } from '@/lib/data/preferences'
import { PreferenceChip } from '@/components/ui/PreferenceChip'
import { Reveal } from '@/components/ui/Reveal'

/** Loose constellation positions (desktop only) — top/left in %. */
const constellation = [
  { top: 6, left: 4, delay: '0s', duration: '7s' },
  { top: 22, left: 52, delay: '1.4s', duration: '8.5s' },
  { top: 36, left: 12, delay: '2.6s', duration: '7.5s' },
  { top: 51, left: 60, delay: '0.7s', duration: '9s' },
  { top: 64, left: 2, delay: '3.1s', duration: '8s' },
  { top: 78, left: 40, delay: '1.9s', duration: '7.2s' },
  { top: 90, left: 8, delay: '2.2s', duration: '8.8s' },
]

export function Personalization() {
  const floating = interests.slice(0, constellation.length)

  return (
    <section
      id="personalization"
      className="relative overflow-hidden bg-ink-900 py-24 md:py-32 lg:py-40"
    >
      <div className="horizon grain pointer-events-none absolute inset-0" />

      <div className="shell relative grid gap-16 lg:grid-cols-[1fr_0.9fr] lg:items-center lg:gap-20">
        <div>
          <Reveal>
            <p className="eyebrow text-gold-400">Personalization</p>
          </Reveal>
          <Reveal delay={0.06}>
            <h2 className="display mt-6 text-[clamp(2.5rem,6.5vw,5rem)] text-paper-50">
              No two trips
              <br />
              should look
              <br />
              the <span className="text-gold-300 italic">same</span>.
            </h2>
          </Reveal>
          <Reveal delay={0.12}>
            <p className="measure mt-8 text-[1.0625rem] leading-[1.7] text-haze-300">
              Two people can book the same week in the same city and want
              completely different days. Pick what you are into and Voyage
              reshapes the plan around it — the pace, the neighbourhoods, and
              what gets a whole afternoon instead of an hour.
            </p>
          </Reveal>
          <Reveal delay={0.18}>
            <ul className="mt-10 space-y-4 border-t border-white/10 pt-8">
              {interests.slice(0, 3).map((interest) => (
                <li key={interest.id} className="flex items-baseline gap-4">
                  <span aria-hidden className="text-base">
                    {interest.glyph}
                  </span>
                  <span className="text-[0.9375rem] text-paper-100">{interest.label}</span>
                  <span className="ml-auto text-right text-[0.875rem] text-haze-500">
                    {interest.effect}
                  </span>
                </li>
              ))}
            </ul>
          </Reveal>
        </div>

        {/* Desktop: drifting constellation. Mobile: an honest wrapped row. */}
        <Reveal delay={0.1} className="lg:h-[30rem]">
          <div className="flex flex-wrap gap-3 lg:hidden">
            {interests.map((interest) => (
              <PreferenceChip
                key={interest.id}
                label={interest.label}
                glyph={interest.glyph}
                readOnly
                size="sm"
              />
            ))}
          </div>

          <div className="relative hidden h-full lg:block">
            {floating.map((interest, i) => {
              const pos = constellation[i]
              return (
                <span
                  key={interest.id}
                  className="absolute"
                  style={{
                    top: `${pos.top}%`,
                    left: `${pos.left}%`,
                    animation: `drift ${pos.duration} ease-in-out ${pos.delay} infinite`,
                  }}
                >
                  <PreferenceChip
                    label={interest.label}
                    glyph={interest.glyph}
                    readOnly
                    className="lift-dark backdrop-blur-sm"
                  />
                </span>
              )
            })}
          </div>
        </Reveal>
      </div>
    </section>
  )
}

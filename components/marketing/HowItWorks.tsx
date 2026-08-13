import { howItWorks } from '@/lib/data/trips'
import { Reveal } from '@/components/ui/Reveal'
import { SectionHeading } from '@/components/ui/SectionHeading'
import { pad } from '@/lib/format'

/**
 * Numbered because this genuinely is a sequence — the rail running through the
 * markers is the same hairline used in the hero and the itinerary timeline.
 */
export function HowItWorks() {
  return (
    <section id="how-it-works" className="bg-paper-100 py-24 text-ink-900 md:py-32 lg:py-40">
      <div className="shell">
        <SectionHeading
          eyebrow="How it works"
          tone="light"
          title={
            <>
              Three steps between
              <br className="hidden sm:block" /> here and <span className="italic">there</span>.
            </>
          }
          lead="No blank page, no twelve open tabs. Answer six questions and Voyage does the sequencing, the timing, and the maths."
        />

        <div className="relative mt-20 md:mt-28">
          {/* Vertical rail on mobile; on desktop each step draws its own
              segment across the grid gap so the line stops at the last node. */}
          <div
            aria-hidden
            className="rail-line absolute top-2 bottom-8 left-[0.4375rem] w-px text-ink-900/35 md:hidden"
          />

          <ol className="grid gap-14 md:grid-cols-3 md:gap-10 lg:gap-16">
            {howItWorks.map((item, i) => (
              <Reveal
                as="li"
                key={item.step}
                delay={i * 0.1}
                className="relative pl-10 md:flex md:h-full md:flex-col md:pl-0"
              >
                <span
                  aria-hidden
                  className="absolute top-1 left-0 grid size-3.5 place-items-center rounded-full border border-ink-900/35 bg-paper-100 md:relative md:top-0 md:mb-8"
                >
                  <span className="size-1.5 rounded-full bg-gold-500" />
                </span>

                {i < howItWorks.length - 1 && (
                  <span
                    aria-hidden
                    className="rail-line-x absolute top-1.75 left-5 -right-10 hidden h-px text-ink-900/45 md:block lg:-right-16"
                  />
                )}

                <p className="eyebrow text-gold-600 md:mt-0">Step {pad(item.step)}</p>
                <h3 className="display mt-4 text-[1.75rem] text-ink-900 md:min-h-17 md:text-[2.125rem]">
                  {item.title}
                </h3>
                <p className="mt-4 max-w-sm text-[1rem] leading-[1.75] text-ink-600">
                  {item.body}
                </p>
                <p className="eyebrow mt-6 text-ink-900/40 md:mt-auto md:pt-8">{item.detail}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}

import { Reveal } from '@/components/ui/Reveal'
import { ButtonLink, Arrow } from '@/components/ui/Button'
import { plate } from '@/lib/format'

export function FinalCta() {
  return (
    <section className="relative isolate overflow-hidden bg-ink-950">
      <div className="plate absolute inset-0 -z-10">
        <img
          src={plate(2400, 1200, '#1d5a5f')}
          alt=""
          aria-hidden
          loading="lazy"
          className="size-full object-cover"
        />
      </div>
      <div className="horizon grain absolute inset-0 -z-10" />

      <div className="shell relative py-28 text-center md:py-40 lg:py-48">
        <Reveal>
          <p className="eyebrow text-gold-400">Two minutes, six questions</p>
        </Reveal>
        <Reveal delay={0.08}>
          <h2 className="display mx-auto mt-7 max-w-4xl text-[clamp(2.75rem,8vw,6.5rem)] text-paper-50">
            Ready to build <span className="text-gold-300 italic">your</span> trip?
          </h2>
        </Reveal>
        <Reveal delay={0.16}>
          <p className="mx-auto mt-7 max-w-lg text-[1.0625rem] leading-[1.7] text-haze-300">
            Answer a few questions about how you travel. Change anything you want
            afterwards.
          </p>
        </Reveal>
        <Reveal delay={0.24}>
          <div className="mt-11 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <ButtonLink href="/plan" size="lg">
              Start planning <Arrow />
            </ButtonLink>
            <ButtonLink href="/trip" variant="ghost" size="lg">
              See a finished trip
            </ButtonLink>
          </div>
        </Reveal>
      </div>
    </section>
  )
}

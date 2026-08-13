import { ButtonLink, Arrow } from '@/components/ui/Button'

export default function NotFound() {
  return (
    <div className="relative grid min-h-dvh place-items-center bg-ink-950 pt-[4.5rem]">
      <div className="horizon grain pointer-events-none absolute inset-0" />
      <div className="shell relative py-24 text-center">
        <p className="eyebrow text-gold-400">404</p>
        <h1 className="display mx-auto mt-6 max-w-2xl text-[clamp(2.5rem,7vw,5rem)] text-paper-50">
          This route doesn&rsquo;t exist.
        </h1>
        <p className="mx-auto mt-6 max-w-md text-[1.0625rem] leading-[1.7] text-haze-300">
          The page you were looking for isn&rsquo;t here. Head back to the start
          or begin planning a trip.
        </p>
        <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <ButtonLink href="/" size="lg">
            Back home <Arrow />
          </ButtonLink>
          <ButtonLink href="/plan" variant="ghost" size="lg">
            Plan a trip
          </ButtonLink>
        </div>
      </div>
    </div>
  )
}

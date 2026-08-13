import Link from 'next/link'
import type { Destination } from '@/lib/types'
import { cx } from '@/lib/format'

type Props = {
  destination: Destination
  /** `feature` gets the taller plate and the larger display size. */
  scale?: 'feature' | 'standard'
  className?: string
}

export function DestinationCard({ destination, scale = 'standard', className }: Props) {
  const feature = scale === 'feature'

  return (
    <Link
      href="/plan"
      className={cx(
        'group relative block overflow-hidden rounded-[3px] transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] will-change-transform hover:-translate-y-1 focus-visible:outline-offset-4',
        className,
      )}
      aria-label={`Plan a trip to ${destination.name}, ${destination.country}`}
    >
      {/* Shadow lives on its own layer so it can fade in independently of the
          card's translate — stacking both on one element flattens the lift. */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 rounded-[3px] opacity-0 shadow-[0_28px_56px_-24px_rgb(4_18_22_/_0.55)] transition-opacity duration-500 group-hover:opacity-100"
      />

      <div
        className={cx(
          'plate grain w-full',
          feature ? 'aspect-[4/5] sm:aspect-[16/13]' : 'aspect-[4/5]',
        )}
      >
        <img
          src={destination.image}
          alt=""
          aria-hidden
          loading="lazy"
          className="size-full object-cover transition-transform duration-[900ms] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-1 group-hover:-translate-y-1 group-hover:scale-[1.04]"
        />
      </div>

      {/* Inset hairline frame — appears on hover, the only chrome the card gets. */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-3 z-20 rounded-[2px] border border-gold-300/0 transition-colors duration-500 group-hover:border-gold-300/45"
      />

      <div className="absolute inset-x-0 bottom-0 z-20 flex flex-col p-6 md:p-8">
        <p className="eyebrow text-gold-300">{destination.country}</p>
        <h3
          className={cx(
            'display mt-3 text-paper-50 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-1',
            feature ? 'text-[clamp(2.5rem,4.5vw,3.75rem)]' : 'text-[clamp(2rem,3vw,2.5rem)]',
          )}
        >
          {destination.name}
        </h3>
        <p
          className={cx(
            'mt-3 max-w-sm leading-relaxed text-haze-200',
            feature ? 'text-[0.9375rem]' : 'text-[0.875rem]',
          )}
        >
          {destination.blurb}
        </p>

        <div className="mt-5 flex items-center justify-between gap-4 border-t border-white/12 pt-4">
          <span className="eyebrow text-haze-400">{destination.season}</span>
          <span className="eyebrow flex items-center gap-2 text-paper-50 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
            Plan
            <span className="transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-1">
              →
            </span>
          </span>
        </div>
      </div>
    </Link>
  )
}

import { cx } from '@/lib/format'

export type Stop = {
  city: string
  /** Optional caption under the city — nights, a note, whatever the page needs. */
  note?: string
}

type Props = {
  stops: Stop[]
  tone?: 'light' | 'dark'
  className?: string
}

/**
 * The route line, laid out horizontally. The same hairline-and-node language
 * as the hero rail, the builder spine, and the itinerary timeline.
 * Collapses to a vertical rail below `sm`.
 */
export function JourneyRail({ stops, tone = 'dark', className }: Props) {
  const inset = `${100 / (stops.length * 2)}%`
  const line = tone === 'dark' ? 'text-haze-400/80' : 'text-ink-900/40'
  const node = tone === 'dark' ? 'border-haze-400 bg-ink-950' : 'border-ink-900/40 bg-paper-50'
  const city = tone === 'dark' ? 'text-paper-50' : 'text-ink-900'
  const note = tone === 'dark' ? 'text-haze-500' : 'text-ink-900/45'

  return (
    <div className={cx('relative', className)}>
      {/* horizontal rail */}
      <div
        aria-hidden
        className={cx('rail-line-x absolute top-[0.3125rem] hidden h-px sm:block', line)}
        style={{ left: inset, right: inset }}
      />
      {/* vertical rail */}
      <div
        aria-hidden
        className={cx('rail-line absolute top-2 bottom-6 left-[0.3125rem] w-px sm:hidden', line)}
      />

      <ol className="flex flex-col gap-6 sm:flex-row sm:gap-0">
        {stops.map((stop, i) => (
          <li
            key={stop.city}
            className="relative flex flex-1 items-start gap-4 pl-0 sm:flex-col sm:items-center sm:gap-0 sm:text-center"
          >
            <span
              aria-hidden
              className={cx(
                'mt-[0.1875rem] grid size-2.5 shrink-0 place-items-center rounded-full border sm:mt-0',
                i === 0 ? 'border-gold-400 bg-gold-400' : node,
              )}
            />
            <div className="sm:mt-5">
              <p className={cx('font-medium', city, 'text-[1.0625rem] sm:text-[1rem]')}>
                {stop.city}
              </p>
              {stop.note && <p className={cx('eyebrow mt-2', note)}>{stop.note}</p>}
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}

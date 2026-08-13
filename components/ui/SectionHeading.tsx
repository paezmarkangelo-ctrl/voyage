import { cx } from '@/lib/format'
import { Reveal } from '@/components/ui/Reveal'

type Props = {
  eyebrow: string
  title: React.ReactNode
  lead?: React.ReactNode
  tone?: 'light' | 'dark'
  align?: 'start' | 'center'
  className?: string
  /** Slot for a CTA that sits opposite the heading on wide screens. */
  aside?: React.ReactNode
}

export function SectionHeading({
  eyebrow,
  title,
  lead,
  tone = 'dark',
  align = 'start',
  className,
  aside,
}: Props) {
  return (
    <div
      className={cx(
        'flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between',
        align === 'center' && 'items-center text-center lg:flex-col lg:items-center',
        className,
      )}
    >
      <div className={cx(align === 'center' && 'flex flex-col items-center')}>
        <Reveal>
          <p className={cx('eyebrow', tone === 'dark' ? 'text-gold-400' : 'text-gold-600')}>
            {eyebrow}
          </p>
        </Reveal>
        <Reveal delay={0.06}>
          <h2
            className={cx(
              'display mt-5 text-[clamp(2.25rem,5.5vw,4.25rem)]',
              tone === 'dark' ? 'text-paper-50' : 'text-ink-900',
            )}
          >
            {title}
          </h2>
        </Reveal>
        {lead && (
          <Reveal delay={0.12}>
            <p
              className={cx(
                'mt-6 max-w-xl text-[1.0625rem] leading-[1.7]',
                tone === 'dark' ? 'text-haze-300' : 'text-ink-600',
              )}
            >
              {lead}
            </p>
          </Reveal>
        )}
      </div>
      {aside && <Reveal delay={0.18}>{aside}</Reveal>}
    </div>
  )
}

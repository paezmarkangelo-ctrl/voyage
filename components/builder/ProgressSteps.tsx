'use client'

import { motion } from 'framer-motion'
import { Check } from 'lucide-react'
import { builderSteps } from '@/lib/data/preferences'
import { cx, pad } from '@/lib/format'

type Props = {
  current: number
  /** Highest step the traveller has reached — earlier steps stay clickable. */
  furthest: number
  onSelect: (index: number) => void
}

/**
 * The builder spine: the same hairline-and-node rail as the hero and the
 * itinerary, turned into a progress indicator. Numbering is honest here —
 * the steps really are a sequence.
 */
export function ProgressSteps({ current, furthest, onSelect }: Props) {
  const total = builderSteps.length
  const progress = total > 1 ? Math.min(current, total - 1) / (total - 1) : 0

  return (
    <div>
      {/* Desktop: named stations on a rail */}
      <div className="relative hidden md:block">
        <div
          aria-hidden
          className="rail-line-x absolute top-[0.4375rem] h-px text-ink-900/35"
          style={{ left: `${100 / (total * 2)}%`, right: `${100 / (total * 2)}%` }}
        />
        <motion.div
          aria-hidden
          className="absolute top-[0.4375rem] h-px origin-left bg-gold-500"
          style={{ left: `${100 / (total * 2)}%`, right: `${100 / (total * 2)}%` }}
          initial={false}
          animate={{ scaleX: progress }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        />

        <ol className="relative flex">
          {builderSteps.map((step, i) => {
            const done = i < current
            const active = i === current
            const reachable = i <= furthest

            return (
              <li key={step.id} className="flex flex-1 flex-col items-center">
                <button
                  type="button"
                  onClick={() => reachable && onSelect(i)}
                  disabled={!reachable}
                  aria-current={active ? 'step' : undefined}
                  className="group flex flex-col items-center gap-4 disabled:cursor-default"
                >
                  <span
                    className={cx(
                      'grid size-3.5 place-items-center rounded-full border transition-colors duration-300',
                      done && 'border-gold-500 bg-gold-500',
                      active && 'border-gold-500 bg-paper-100',
                      !done && !active && 'border-ink-900/30 bg-paper-100',
                    )}
                  >
                    {done ? (
                      <Check className="size-2 text-paper-50" strokeWidth={3.5} />
                    ) : (
                      <span
                        className={cx(
                          'size-1.5 rounded-full transition-colors duration-300',
                          active ? 'bg-gold-500' : 'bg-transparent',
                        )}
                      />
                    )}
                  </span>

                  <span className="flex flex-col items-center gap-1.5">
                    <span
                      className={cx(
                        'eyebrow transition-colors duration-300',
                        active ? 'text-gold-600' : done ? 'text-ink-900/50' : 'text-ink-900/30',
                      )}
                    >
                      {pad(i + 1)}
                    </span>
                    <span
                      className={cx(
                        'text-[0.875rem] transition-colors duration-300',
                        active
                          ? 'font-medium text-ink-900'
                          : reachable
                            ? 'text-ink-600 group-hover:text-ink-900'
                            : 'text-ink-900/35',
                      )}
                    >
                      {step.label}
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
        </ol>
      </div>

      {/* Mobile: one line of state plus a bar */}
      <div className="md:hidden">
        <div className="flex items-baseline justify-between">
          <p className="text-[0.9375rem] font-medium text-ink-900">
            {builderSteps[Math.min(current, total - 1)].label}
          </p>
          <p className="eyebrow text-ink-900/45">
            {pad(Math.min(current + 1, total))} / {pad(total)}
          </p>
        </div>
        <div className="mt-3 h-px w-full bg-ink-900/15">
          <motion.div
            className="h-px origin-left bg-gold-500"
            initial={false}
            animate={{ scaleX: (Math.min(current, total - 1) + 1) / total }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            style={{ width: '100%' }}
          />
        </div>
      </div>
    </div>
  )
}

'use client'

import { motion } from 'framer-motion'
import { Check } from 'lucide-react'
import { interests } from '@/lib/data/preferences'
import { StepHeading } from './StepHeading'
import { cx } from '@/lib/format'

type Props = {
  selected: string[]
  onToggle: (id: string) => void
}

export function InterestSelector({ selected, onToggle }: Props) {
  return (
    <div>
      <StepHeading
        title="What are you into?"
        subtitle="Pick as many as you like. Voyage gives the ones you choose more room in the plan."
      />

      <div className="mt-10 flex items-baseline justify-between gap-4 border-b border-ink-900/12 pb-4">
        <p className="eyebrow text-ink-900/45">Interests</p>
        <motion.p
          key={selected.length}
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className={cx(
            'text-[0.9375rem] font-medium',
            selected.length > 0 ? 'text-gold-700' : 'text-ink-600',
          )}
        >
          {selected.length} selected
        </motion.p>
      </div>

      <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {interests.map((interest) => {
          const active = selected.includes(interest.id)
          return (
            <li key={interest.id}>
              <motion.button
                type="button"
                onClick={() => onToggle(interest.id)}
                aria-pressed={active}
                whileTap={{ scale: 0.98 }}
                transition={{ duration: 0.15 }}
                className={cx(
                  'flex w-full items-center gap-4 rounded-[4px] border p-5 text-left transition-[background-color,border-color,box-shadow] duration-250',
                  active
                    ? 'lift-gold border-gold-600/60 bg-gold-400/14'
                    : 'border-ink-900/12 bg-paper-50 hover:border-ink-900/28',
                )}
              >
                <motion.span
                  aria-hidden
                  className="text-[1.5rem] leading-none"
                  animate={active ? { scale: [1, 1.28, 1], rotate: [0, -8, 0] } : { scale: 1 }}
                  transition={{ duration: 0.45, ease: [0.34, 1.36, 0.64, 1] }}
                >
                  {interest.glyph}
                </motion.span>

                <span className="min-w-0 flex-1">
                  <span className="block text-[1rem] font-medium text-ink-900">
                    {interest.label}
                  </span>
                  <span className="mt-0.5 block truncate text-[0.8125rem] text-ink-600">
                    {interest.effect}
                  </span>
                </span>

                <span
                  className={cx(
                    'grid size-5 shrink-0 place-items-center rounded-full border transition-all duration-250',
                    active
                      ? 'scale-100 border-gold-500 bg-gold-500 text-ink-950'
                      : 'scale-90 border-ink-900/20 text-transparent',
                  )}
                >
                  <Check className="size-3" strokeWidth={3} />
                </span>
              </motion.button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

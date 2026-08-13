'use client'

import { motion } from 'framer-motion'
import {
  BUDGET_MAX,
  BUDGET_MIN,
  BUDGET_STEP,
  accommodationTiers,
  budgetPresets,
} from '@/lib/data/preferences'
import type { AccommodationId } from '@/lib/types'
import { StepHeading } from './StepHeading'
import { cx, formatPeso } from '@/lib/format'

type Props = {
  amount: number
  /** Empty until the traveller picks one — the step is not valid without it. */
  accommodation: AccommodationId | ''
  travelers: number
  days: number
  onAmountChange: (value: number) => void
  onAccommodationChange: (id: AccommodationId) => void
}

export function BudgetSelector({
  amount,
  accommodation,
  travelers,
  days,
  onAmountChange,
  onAccommodationChange,
}: Props) {
  const pct = ((amount - BUDGET_MIN) / (BUDGET_MAX - BUDGET_MIN)) * 100
  const atCeiling = amount >= BUDGET_MAX
  const total = amount * travelers

  return (
    <div>
      <StepHeading
        title="What's your budget?"
        subtitle="An estimate is enough. Voyage keeps activities, food, and stays inside it."
      />

      <div className="mt-14 rounded-[4px] border border-ink-900/12 bg-paper-50 p-7 md:p-10">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow text-ink-900/45">Estimated budget per person</p>
            <motion.p
              key={amount}
              initial={{ opacity: 0.5 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.15 }}
              className="display mt-4 text-[clamp(2.75rem,7vw,4.5rem)] text-ink-900 tabular-nums"
            >
              {formatPeso(amount)}
              {atCeiling && <span className="text-gold-600">+</span>}
            </motion.p>
          </div>
          <p className="text-[0.9375rem] text-ink-600">
            About{' '}
            <span className="font-medium text-ink-900">
              {formatPeso(total)}
              {atCeiling && '+'}
            </span>{' '}
            for {travelers} {travelers === 1 ? 'traveller' : 'travellers'} across{' '}
            {days} {days === 1 ? 'day' : 'days'}.
          </p>
        </div>

        <div className="relative mt-10">
          {/* Inset by half a thumb so the fill lines up with the thumb's travel. */}
          <div aria-hidden className="pointer-events-none absolute top-[1.1875rem] right-3 left-3 h-px">
            <div className="absolute inset-x-0 h-px bg-ink-900/18" />
            <div
              className="absolute left-0 h-px bg-gold-500"
              style={{ width: `${pct}%` }}
            />
          </div>
          <input
            type="range"
            min={BUDGET_MIN}
            max={BUDGET_MAX}
            step={BUDGET_STEP}
            value={amount}
            onChange={(e) => onAmountChange(Number(e.target.value))}
            aria-label="Budget per person in Philippine pesos"
            aria-valuetext={`${formatPeso(amount)}${atCeiling ? ' or more' : ''}`}
            className="slider slider--light relative z-10"
          />
          <div className="flex justify-between">
            <span className="eyebrow text-ink-900/35">{formatPeso(BUDGET_MIN)}</span>
            <span className="eyebrow text-ink-900/35">{formatPeso(BUDGET_MAX)}+</span>
          </div>
        </div>

        <div className="mt-10 grid gap-3 sm:grid-cols-3">
          {budgetPresets.map((preset) => {
            const active = amount === preset.amount
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onAmountChange(preset.amount)}
                aria-pressed={active}
                className={cx(
                  'rounded-[4px] border p-5 text-left transition-[background-color,border-color] duration-200',
                  active
                    ? 'border-gold-600/60 bg-gold-400/14'
                    : 'border-ink-900/12 hover:border-ink-900/28',
                )}
              >
                <span className="block text-[1rem] font-medium text-ink-900">
                  {preset.label}
                </span>
                <span className="mt-1 block font-mono text-[0.8125rem] text-gold-700">
                  {formatPeso(preset.amount)}
                </span>
                <span className="mt-2 block text-[0.8125rem] leading-relaxed text-ink-600">
                  {preset.description}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      <section className="mt-12">
        <div className="flex items-baseline justify-between gap-4 border-b border-ink-900/12 pb-4">
          <h3 className="eyebrow text-ink-900/45">Accommodation</h3>
          <p className="text-[0.875rem] text-ink-600">Where you&rsquo;d rather sleep</p>
        </div>

        <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {accommodationTiers.map((tier) => {
            const active = tier.id === accommodation
            return (
              <li key={tier.id}>
                <motion.button
                  type="button"
                  onClick={() => onAccommodationChange(tier.id)}
                  aria-pressed={active}
                  whileTap={{ scale: 0.98 }}
                  transition={{ duration: 0.15 }}
                  className={cx(
                    'flex h-full w-full flex-col rounded-[4px] border p-5 text-left transition-[background-color,border-color,box-shadow] duration-250',
                    active
                      ? 'lift-gold border-gold-600/60 bg-gold-400/14'
                      : 'border-ink-900/12 bg-paper-50 hover:border-ink-900/28',
                  )}
                >
                  <span className="display text-[1.375rem] text-ink-900">{tier.label}</span>
                  <span className="mt-2 flex-1 text-[0.8125rem] leading-relaxed text-ink-600">
                    {tier.description}
                  </span>
                  <span className="eyebrow mt-4 text-gold-700">{tier.nightly}</span>
                </motion.button>
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}

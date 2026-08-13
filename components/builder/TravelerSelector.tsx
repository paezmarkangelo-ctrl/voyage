'use client'

import { motion } from 'framer-motion'
import { Heart, Home, Minus, Plus, User, Users } from 'lucide-react'
import type { TravelerTypeId } from '@/lib/types'
import { travelerTypes } from '@/lib/data/preferences'
import { StepHeading } from './StepHeading'
import { cx } from '@/lib/format'

const icons = { user: User, heart: Heart, users: Users, home: Home }

type Props = {
  typeId: TravelerTypeId
  adults: number
  children: number
  onTypeChange: (id: TravelerTypeId) => void
  onCountChange: (next: { adults: number; children: number }) => void
}

export function TravelerSelector({
  typeId,
  adults,
  children,
  onTypeChange,
  onCountChange,
}: Props) {
  return (
    <div>
      <StepHeading
        title="Who's coming?"
        subtitle="This changes the pace, the pricing, and the kind of places we suggest."
      />

      <ul className="mt-12 grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
        {travelerTypes.map((type) => {
          const Icon = icons[type.icon]
          const selected = type.id === typeId
          return (
            <li key={type.id}>
              <motion.button
                type="button"
                onClick={() => onTypeChange(type.id)}
                aria-pressed={selected}
                whileTap={{ scale: 0.98 }}
                transition={{ duration: 0.15 }}
                className={cx(
                  'flex h-full w-full flex-col items-start rounded-[4px] border p-6 text-left transition-[background-color,border-color,box-shadow] duration-250',
                  selected
                    ? 'lift-gold border-gold-600/60 bg-gold-400/14'
                    : 'border-ink-900/12 bg-paper-50 hover:border-ink-900/28 hover:lift-light',
                )}
              >
                <Icon
                  className={cx(
                    'size-6 transition-colors duration-250',
                    selected ? 'text-gold-700' : 'text-ink-900/45',
                  )}
                  strokeWidth={1.5}
                />
                <span className="display mt-6 text-[1.5rem] text-ink-900">{type.label}</span>
                <span className="mt-2 text-[0.875rem] leading-relaxed text-ink-600">
                  {type.description}
                </span>
              </motion.button>
            </li>
          )
        })}
      </ul>

      <div className="mt-10 grid gap-px overflow-hidden rounded-[4px] border border-ink-900/10 bg-ink-900/10 sm:grid-cols-2">
        <Counter
          label="Adults"
          caption="Age 13 and over"
          value={adults}
          min={1}
          max={12}
          onChange={(adults) => onCountChange({ adults, children })}
        />
        <Counter
          label="Children"
          caption="Age 12 and under"
          value={children}
          min={0}
          max={8}
          onChange={(children) => onCountChange({ adults, children })}
        />
      </div>
    </div>
  )
}

function Counter({
  label,
  caption,
  value,
  min,
  max,
  onChange,
}: {
  label: string
  caption: string
  value: number
  min: number
  max: number
  onChange: (value: number) => void
}) {
  return (
    <div className="flex items-center justify-between gap-6 bg-paper-50 px-6 py-6">
      <div>
        <p className="text-[1rem] font-medium text-ink-900">{label}</p>
        <p className="mt-1 text-[0.8125rem] text-ink-600">{caption}</p>
      </div>
      <div className="flex items-center gap-4">
        <StepButton
          label={`Remove one ${label.toLowerCase().replace(/s$/, '')}`}
          onClick={() => onChange(Math.max(min, value - 1))}
          disabled={value <= min}
        >
          <Minus className="size-4" strokeWidth={2} />
        </StepButton>
        <span className="w-8 text-center font-mono text-[1.25rem] text-ink-900 tabular-nums">
          {value}
        </span>
        <StepButton
          label={`Add one ${label.toLowerCase().replace(/s$/, '')}`}
          onClick={() => onChange(Math.min(max, value + 1))}
          disabled={value >= max}
        >
          <Plus className="size-4" strokeWidth={2} />
        </StepButton>
      </div>
    </div>
  )
}

function StepButton({
  children,
  onClick,
  disabled,
  label,
}: {
  children: React.ReactNode
  onClick: () => void
  disabled: boolean
  label: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="grid size-9 place-items-center rounded-full border border-ink-900/15 text-ink-800 transition-colors duration-200 hover:border-gold-600 hover:text-gold-700 disabled:pointer-events-none disabled:opacity-30"
    >
      {children}
    </button>
  )
}

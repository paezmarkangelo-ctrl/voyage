'use client'

import { motion } from 'framer-motion'
import type { ItineraryDay } from '@/lib/types'
import { cx, pad } from '@/lib/format'

type Props = {
  days: ItineraryDay[]
  activeDay: number
  onSelect: (day: number) => void
}

export function DaySelector({ days, activeDay, onSelect }: Props) {
  return (
    <div className="relative">
      <div
        aria-hidden
        className="rail-line-x pointer-events-none absolute inset-x-0 bottom-0 h-px text-haze-500/60"
      />

      <div
        className="no-scrollbar -mx-5 flex gap-1 overflow-x-auto px-5 md:mx-0 md:px-0"
        role="tablist"
        aria-label="Trip days"
      >
        {days.map((day) => {
          const active = day.day === activeDay
          return (
            <button
              key={day.day}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSelect(day.day)}
              className={cx(
                'relative shrink-0 px-4 py-4 text-left transition-colors duration-250 sm:px-5',
                active ? 'text-paper-50' : 'text-haze-400 hover:text-paper-100',
              )}
            >
              <span className="eyebrow block">Day {pad(day.day)}</span>
              <span className="mt-2 block text-[0.9375rem] whitespace-nowrap">
                {day.city}
              </span>

              {active && (
                <motion.span
                  layoutId="day-underline"
                  className="absolute inset-x-0 -bottom-px h-0.5 bg-gold-400"
                  transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                />
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}

'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { StepHeading } from './StepHeading'
import { cx } from '@/lib/format'
import {
  WEEKDAYS,
  addMonths,
  daysBetween,
  formatLongDate,
  monthGrid,
  monthLabel,
  parseISO,
  toISO,
} from '@/lib/dates'

type Props = {
  departure: string
  ret: string
  flexible: boolean
  onChange: (next: { departure: string; ret: string }) => void
  onFlexibleChange: (value: boolean) => void
}

export function DateSelector({ departure, ret, flexible, onChange, onFlexibleChange }: Props) {
  const [cursor, setCursor] = useState(() => {
    const d = parseISO(departure)
    return new Date(d.getFullYear(), d.getMonth(), 1)
  })
  /** Which end the next click sets. */
  const [picking, setPicking] = useState<'start' | 'end'>('start')
  const [hovered, setHovered] = useState<string | null>(null)

  // The range is inclusive of both ends: leave on the 14th, home on the 20th,
  // is seven days and six nights.
  const nights = daysBetween(departure, ret)
  const tripDays = nights + 1

  function handlePick(iso: string) {
    if (picking === 'start') {
      onChange({ departure: iso, ret: iso })
      setPicking('end')
      return
    }
    if (parseISO(iso) < parseISO(departure)) {
      onChange({ departure: iso, ret: departure })
    } else {
      onChange({ departure, ret: iso })
    }
    setPicking('start')
    setHovered(null)
  }

  // While choosing the return date, the range previews under the cursor.
  const previewEnd = picking === 'end' && hovered && hovered > departure ? hovered : ret

  return (
    <div>
      <StepHeading
        title="When are you going?"
        subtitle="Pick a departure and a return. You can change either one later."
      />

      <div className="mt-12 grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-14">
        <div className="lift-light rounded-[4px] border border-ink-900/10 bg-paper-50 p-5 sm:p-7">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setCursor(addMonths(cursor, -1))}
              aria-label="Previous month"
              className="grid size-9 shrink-0 place-items-center rounded-[3px] border border-ink-900/12 text-ink-700 transition-colors duration-200 hover:border-ink-900/30 hover:text-ink-900"
            >
              <ChevronLeft className="size-4" strokeWidth={1.75} />
            </button>

            <div className="grid flex-1 gap-6 sm:grid-cols-2">
              <p className="display text-center text-[1.25rem] text-ink-900">
                {monthLabel(cursor)}
              </p>
              <p className="display hidden text-center text-[1.25rem] text-ink-900 sm:block">
                {monthLabel(addMonths(cursor, 1))}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setCursor(addMonths(cursor, 1))}
              aria-label="Next month"
              className="grid size-9 shrink-0 place-items-center rounded-[3px] border border-ink-900/12 text-ink-700 transition-colors duration-200 hover:border-ink-900/30 hover:text-ink-900"
            >
              <ChevronRight className="size-4" strokeWidth={1.75} />
            </button>
          </div>

          <div className="mt-7 grid gap-8 px-0 sm:grid-cols-2 sm:gap-6 sm:px-12">
            <Month
              month={cursor}
              departure={departure}
              end={previewEnd}
              onPick={handlePick}
              onHover={setHovered}
            />
            <div className="hidden sm:block">
              <Month
                month={addMonths(cursor, 1)}
                departure={departure}
                end={previewEnd}
                onPick={handlePick}
                onHover={setHovered}
              />
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[4px] border border-ink-900/10 bg-ink-900/10">
            <Readout label="Departure" value={formatLongDate(departure)} />
            <Readout label="Return" value={formatLongDate(ret)} />
          </div>

          <div className="rounded-[4px] border border-ink-900/10 bg-gold-400/12 px-6 py-7">
            <p className="eyebrow text-gold-700">Trip duration</p>
            <p className="display mt-3 text-[2.5rem] text-ink-900">
              {tripDays} {tripDays === 1 ? 'day' : 'days'}
            </p>
            <p className="mt-2 text-[0.875rem] text-ink-600">
              {nights} {nights === 1 ? 'night' : 'nights'} of accommodation
            </p>
          </div>

          <button
            type="button"
            onClick={() => onFlexibleChange(!flexible)}
            aria-pressed={flexible}
            className={cx(
              'flex items-start gap-4 rounded-[4px] border p-5 text-left transition-colors duration-200',
              flexible
                ? 'border-gold-600/50 bg-gold-400/12'
                : 'border-ink-900/12 bg-paper-50 hover:border-ink-900/25',
            )}
          >
            <span
              className={cx(
                'relative mt-0.5 h-5 w-9 shrink-0 rounded-full transition-colors duration-300',
                flexible ? 'bg-gold-500' : 'bg-ink-900/18',
              )}
            >
              <motion.span
                className="absolute top-0.5 left-0.5 size-4 rounded-full bg-paper-50 shadow-sm"
                animate={{ x: flexible ? 16 : 0 }}
                transition={{ type: 'spring', stiffness: 500, damping: 32 }}
              />
            </span>
            <span>
              <span className="block text-[0.9375rem] font-medium text-ink-900">
                I&rsquo;m flexible with dates
              </span>
              <span className="mt-1 block text-[0.875rem] leading-relaxed text-ink-600">
                Voyage will suggest nearby dates with better weather and lower
                prices.
              </span>
            </span>
          </button>
        </div>
      </div>
    </div>
  )
}

function Readout({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-paper-50 px-5 py-6">
      <p className="eyebrow text-ink-900/45">{label}</p>
      <p className="mt-3 text-[0.9375rem] font-medium text-ink-900">{value}</p>
    </div>
  )
}

function Month({
  month,
  departure,
  end,
  onPick,
  onHover,
}: {
  month: Date
  departure: string
  end: string
  onPick: (iso: string) => void
  onHover: (iso: string | null) => void
}) {
  const cells = monthGrid(month)

  return (
    <div>
      <div className="grid grid-cols-7 gap-y-1">
        {WEEKDAYS.map((d) => (
          <span
            key={d}
            className="eyebrow pb-3 text-center text-ink-900/30"
            aria-hidden
          >
            {d}
          </span>
        ))}

        {cells.map((date, i) => {
          if (!date) return <span key={`pad-${i}`} />
          const iso = toISO(date)
          const isStart = iso === departure
          const isEnd = iso === end
          const inRange = iso > departure && iso < end

          return (
            <button
              key={iso}
              type="button"
              onClick={() => onPick(iso)}
              onMouseEnter={() => onHover(iso)}
              onMouseLeave={() => onHover(null)}
              aria-label={iso}
              aria-pressed={isStart || isEnd}
              className={cx(
                'relative flex h-9 items-center justify-center font-mono text-[0.8125rem] transition-colors duration-150',
                inRange && 'bg-gold-400/22 text-ink-900',
                isStart && 'rounded-l-[3px] bg-gold-500 font-semibold text-ink-950',
                isEnd && 'rounded-r-[3px] bg-gold-500 font-semibold text-ink-950',
                isStart && isEnd && 'rounded-[3px]',
                !isStart && !isEnd && !inRange && 'text-ink-700 hover:bg-ink-900/8',
              )}
            >
              {date.getDate()}
            </button>
          )
        })}
      </div>
    </div>
  )
}

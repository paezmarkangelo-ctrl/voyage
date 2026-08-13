'use client'

import { motion } from 'framer-motion'
import { travelStyles } from '@/lib/data/preferences'
import type { TravelStyle } from '@/lib/types'
import { StepHeading } from './StepHeading'
import { cx } from '@/lib/format'

type Props = {
  value: TravelStyle['id']
  onChange: (value: TravelStyle['id']) => void
}

/** A sample day, drawn at each pace. Blocks are start hour + length in hours. */
const dayShape: Record<TravelStyle['id'], Array<[number, number]>> = {
  relaxed: [
    [10, 2],
    [15, 3],
  ],
  balanced: [
    [9, 2],
    [12, 1.5],
    [15, 2],
    [19, 2],
  ],
  packed: [
    [8, 1.5],
    [10, 2],
    [13, 1.5],
    [15, 2],
    [18, 1.5],
    [20, 2],
  ],
}

const DAY_START = 7
const DAY_END = 23

export function TravelStyleSelector({ value, onChange }: Props) {
  const index = travelStyles.findIndex((s) => s.id === value)
  const style = travelStyles[index]
  const blocks = dayShape[value]
  const span = DAY_END - DAY_START

  return (
    <div>
      <StepHeading
        title="How do you like to travel?"
        subtitle="This sets how full each day gets. You can change the pace of any single day afterwards."
      />

      <div className="mt-14">
        <div className="relative">
          {/* Rail with a stop for each pace */}
          {/* Inset by half a thumb so the stops line up with the thumb's travel. */}
          <div aria-hidden className="pointer-events-none absolute top-[1.1875rem] right-3 left-3 h-px">
            <div className="rail-line-x absolute inset-x-0 h-px text-ink-900/35" />
            <motion.div
              className="absolute left-0 h-px origin-left bg-gold-500"
              animate={{ scaleX: index / (travelStyles.length - 1) }}
              initial={false}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              style={{ width: '100%' }}
            />
            {travelStyles.map((s, i) => (
              <span
                key={s.id}
                className={cx(
                  'absolute -top-[0.3125rem] size-2.5 -translate-x-1/2 rounded-full border transition-colors duration-300',
                  i <= index ? 'border-gold-500 bg-gold-500' : 'border-ink-900/30 bg-paper-100',
                )}
                style={{ left: `${(i / (travelStyles.length - 1)) * 100}%` }}
              />
            ))}
          </div>

          <input
            type="range"
            min={0}
            max={travelStyles.length - 1}
            step={1}
            value={index}
            onChange={(e) => onChange(travelStyles[Number(e.target.value)].id)}
            aria-label="Travel pace"
            aria-valuetext={style.label}
            className="slider slider--light relative z-10"
          />
        </div>

        <div className="mt-4 grid grid-cols-3">
          {travelStyles.map((s, i) => (
            <button
              key={s.id}
              type="button"
              onClick={() => onChange(s.id)}
              className={cx(
                'text-[0.9375rem] transition-colors duration-200',
                i === 0 && 'text-left',
                i === 1 && 'text-center',
                i === 2 && 'text-right',
                s.id === value ? 'font-medium text-ink-900' : 'text-ink-600 hover:text-ink-900',
              )}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-14 grid gap-8 lg:grid-cols-[1fr_1.15fr] lg:gap-12">
        <div className="rounded-[4px] border border-gold-600/40 bg-gold-400/12 p-7">
          <p className="eyebrow text-gold-700">{style.perDay}</p>
          <motion.h3
            key={style.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="display mt-4 text-[2.25rem] text-ink-900"
          >
            {style.label}
          </motion.h3>
          <p className="mt-3 text-[1rem] leading-[1.7] text-ink-600">{style.description}</p>
        </div>

        {/* The interface changes shape with the pace: a sample day, drawn. */}
        <div className="rounded-[4px] border border-ink-900/12 bg-paper-50 p-7">
          <div className="flex items-baseline justify-between">
            <p className="eyebrow text-ink-900/45">A day at this pace</p>
            <p className="eyebrow text-ink-900/30">
              {blocks.length} {blocks.length === 1 ? 'activity' : 'activities'}
            </p>
          </div>

          <div className="relative mt-8 h-24">
            <div aria-hidden className="absolute inset-x-0 top-0 h-px bg-ink-900/12" />
            {blocks.map(([start, length], i) => (
              <motion.div
                key={`${value}-${i}`}
                initial={{ opacity: 0, scaleY: 0.4 }}
                animate={{ opacity: 1, scaleY: 1 }}
                transition={{
                  duration: 0.4,
                  delay: i * 0.05,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="absolute top-0 origin-top rounded-[2px] bg-gold-500/85"
                style={{
                  left: `${((start - DAY_START) / span) * 100}%`,
                  width: `${(length / span) * 100}%`,
                  height: '3.25rem',
                }}
              />
            ))}
            <div className="absolute inset-x-0 bottom-0 flex justify-between">
              {['7 AM', '12 PM', '5 PM', '11 PM'].map((t) => (
                <span key={t} className="eyebrow text-ink-900/30">
                  {t}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

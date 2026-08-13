'use client'

import { motion } from 'framer-motion'
import { Sparkles } from 'lucide-react'
import type { Destination } from '@/lib/types'
import {
  accommodationTiers,
  interests as allInterests,
  travelStyles,
  travelerTypes,
} from '@/lib/data/preferences'
import { PreferenceChip } from '@/components/ui/PreferenceChip'
import { Notice } from '@/components/ui/Notice'
import { cx, formatPeso } from '@/lib/format'
import { formatRange } from '@/lib/dates'
import { stepIndexOf } from '@/lib/builder/validation'
import type { BuilderState } from '@/lib/builder/state'

type Props = {
  state: BuilderState
  destination: Destination | null
  days: number
  nights: number
  error: string | null
  /** True from the moment "Build my trip" is pressed until the trip page takes over. */
  building: boolean
  /** Jumps back to a step without losing anything already chosen. */
  onEdit: (stepIndex: number) => void
  onBuild: () => void
}

export function TripSummary({
  state,
  destination,
  days,
  nights,
  error,
  building,
  onEdit,
  onBuild,
}: Props) {
  const travelers = state.adults + state.children
  const style = travelStyles.find((s) => s.id === state.style)
  const stay = accommodationTiers.find((t) => t.id === state.accommodation)
  const group = travelerTypes.find((t) => t.id === state.travelerType)
  const chosen = allInterests.filter((i) => state.interests.includes(i.id))

  const rows = [
    {
      label: 'Destination',
      step: stepIndexOf('destination'),
      value: destination ? (
        <span className="inline-flex items-center gap-2.5">
          <span className="rounded-[2px] bg-ink-900/8 px-1.5 py-0.5 font-mono text-[0.6875rem] tracking-wider text-ink-700">
            {destination.code}
          </span>
          {destination.name}, {destination.country}
        </span>
      ) : (
        'Not set'
      ),
    },
    {
      label: 'Dates',
      step: stepIndexOf('dates'),
      value: `${formatRange(state.departure, state.ret)} · ${days} ${days === 1 ? 'day' : 'days'}, ${nights} ${nights === 1 ? 'night' : 'nights'}${state.flexible ? ' · flexible' : ''}`,
    },
    {
      label: 'Travellers',
      step: stepIndexOf('travelers'),
      value: `${travelers} ${travelers === 1 ? 'traveller' : 'travellers'}${group ? ` · ${group.label}` : ''}${state.children > 0 ? ` · ${state.children} ${state.children === 1 ? 'child' : 'children'}` : ''}`,
    },
    { label: 'Pace', step: stepIndexOf('style'), value: style?.label ?? '—' },
    {
      label: 'Budget',
      step: stepIndexOf('budget'),
      value: `${formatPeso(state.budget)} per person`,
    },
    {
      label: 'Accommodation',
      step: stepIndexOf('budget'),
      value: stay?.label ?? 'Not set',
    },
  ]

  return (
    <div>
      <header className="max-w-2xl">
        <p className="eyebrow text-gold-600">Everything checks out</p>
        <h2 className="display mt-5 text-[clamp(2rem,5vw,3.5rem)] text-ink-900">
          Ready to build your trip?
        </h2>
        <p className="mt-4 text-[1.0625rem] leading-[1.7] text-ink-600">
          Here is what we&rsquo;ll plan around. Change any line and you&rsquo;ll
          come straight back here — nothing else is lost.
        </p>
      </header>

      <div className="mt-12 grid gap-8 lg:grid-cols-[1.25fr_1fr] lg:gap-12">
        <div className="lift-light overflow-hidden rounded-[4px] border border-ink-900/10 bg-paper-50">
          <div className="flex items-baseline justify-between gap-4 border-b border-ink-900/10 px-7 py-5">
            <p className="eyebrow text-ink-900/45">Trip brief</p>
            <p className="eyebrow text-ink-900/30">
              {days} {days === 1 ? 'day' : 'days'}
            </p>
          </div>

          <dl>
            {rows.map((row, i) => (
              <motion.div
                key={row.label}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: i * 0.05, ease: [0.16, 1, 0.3, 1] }}
                className="group/row flex flex-col gap-1 border-b border-ink-900/8 px-7 py-5 last:border-b-0 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6"
              >
                <dt className="eyebrow text-ink-900/45">{row.label}</dt>
                <dd className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-[1rem] font-medium text-ink-900 sm:justify-end sm:text-right">
                  {row.value}
                  <EditButton label={row.label} onClick={() => onEdit(row.step)} />
                </dd>
              </motion.div>
            ))}
          </dl>

          <div className="border-t border-ink-900/10 px-7 py-6">
            <div className="flex items-baseline justify-between gap-4">
              <p className="eyebrow text-ink-900/45">Interests</p>
              <EditButton label="Interests" onClick={() => onEdit(stepIndexOf('interests'))} />
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {chosen.length > 0 ? (
                chosen.map((interest) => (
                  <PreferenceChip
                    key={interest.id}
                    label={interest.label}
                    glyph={interest.glyph}
                    tone="light"
                    size="sm"
                    readOnly
                  />
                ))
              ) : (
                <p className="text-[0.9375rem] text-ink-600">
                  None picked yet — choose at least one so we know what to build
                  around.
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-col">
          {destination && (
            <div className="plate grain aspect-[4/3] w-full rounded-[4px] lg:aspect-[5/4]">
              <img src={destination.image} alt="" aria-hidden className="size-full object-cover" />
              <span className="absolute inset-x-0 bottom-0 z-20 block p-6">
                <span className="eyebrow block text-gold-300">{destination.country}</span>
                <span className="display mt-2 block text-[2rem] text-paper-50">
                  {destination.name}
                </span>
                <span className="eyebrow mt-2 block text-haze-400">{destination.coords}</span>
              </span>
            </div>
          )}

          <div className="mt-6">
            <Notice message={error} className="mb-4" />

            <button
              type="button"
              onClick={onBuild}
              disabled={building}
              className="lift-gold group flex h-14 w-full items-center justify-center gap-2.5 rounded-[3px] bg-gold-400 text-[1.0625rem] font-medium text-ink-950 transition-[background-color,transform] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-0.5 hover:bg-gold-300 active:translate-y-0 disabled:cursor-wait disabled:opacity-60 disabled:hover:translate-y-0"
            >
              {building ? 'Building your trip…' : 'Build my trip'}
              <Sparkles
                className={cx(
                  'size-[1.125em] transition-transform duration-300 ease-spring',
                  building ? 'animate-pulse' : 'group-hover:scale-125 group-hover:rotate-12',
                )}
              />
            </button>
            <p className="mt-4 text-center text-[0.8125rem] text-ink-600">
              Usually ready in a few seconds — a little longer if we&rsquo;re
              building something more personalized. Nothing is booked at this
              step.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

function EditButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="eyebrow shrink-0 text-ink-900/30 underline-offset-4 transition-colors duration-200 hover:text-gold-700 hover:underline"
    >
      Change<span className="sr-only"> {label}</span>
    </button>
  )
}

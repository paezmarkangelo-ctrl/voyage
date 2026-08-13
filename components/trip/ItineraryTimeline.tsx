'use client'

import { AnimatePresence, motion } from 'framer-motion'
import type { Activity, ItineraryDay } from '@/lib/types'
import { pad } from '@/lib/format'
import { ActivityCard } from './ActivityCard'

type Props = {
  day: ItineraryDay
  /** Template ids the traveller has saved. */
  favourites: string[]
  onOpenActivity: (activity: Activity) => void
}

export function ItineraryTimeline({ day, favourites, onOpenActivity }: Props) {
  return (
    <AnimatePresence mode="wait">
      <motion.section
        key={day.day}
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        aria-label={`Day ${day.day} itinerary`}
      >
        <header className="flex flex-col gap-3 border-b border-white/10 pb-8 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow text-gold-400">Day {pad(day.day)}</p>
            <h3 className="display mt-4 text-[clamp(1.875rem,4vw,2.75rem)] text-paper-50">
              {day.title}
            </h3>
            <p className="mt-3 max-w-md text-[0.9375rem] leading-relaxed text-haze-400">
              {day.summary}
            </p>
          </div>
          <div className="shrink-0 text-left sm:text-right">
            <p className="eyebrow text-haze-500">{day.date}</p>
            <p className="mt-2 text-[0.9375rem] text-haze-300">
              {day.activities.length} activities · {day.city}
            </p>
          </div>
        </header>

        {day.activities.length === 0 ? (
          <p className="mt-10 rounded-[4px] border border-dashed border-white/15 px-6 py-10 text-center text-[0.9375rem] text-haze-400">
            This day is empty. Regenerate the trip to fill it back in.
          </p>
        ) : (
          <ol className="mt-10">
            <AnimatePresence mode="popLayout">
              {day.activities.map((activity, i) => (
                <ActivityCard
                  key={activity.id}
                  activity={activity}
                  index={i}
                  favourite={Boolean(activity.templateId && favourites.includes(activity.templateId))}
                  onOpen={onOpenActivity}
                  connected={i < day.activities.length - 1}
                />
              ))}
            </AnimatePresence>
          </ol>
        )}

        <p className="pl-[4.5rem] text-[0.875rem] text-haze-500 sm:pl-[7rem]">
          End of day {day.day}.
        </p>
      </motion.section>
    </AnimatePresence>
  )
}

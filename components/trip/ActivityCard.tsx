'use client'

import { motion } from 'framer-motion'
import { Heart, MapPin, Star } from 'lucide-react'
import type { Activity } from '@/lib/types'
import { costLabel, formatDuration, formatTime, ratingIsShowable } from '@/lib/format'

type Props = {
  activity: Activity
  index: number
  favourite: boolean
  onOpen: (activity: Activity) => void
  /** Draws the rail through the bottom of the row; false on the last item. */
  connected: boolean
}

/**
 * One stop on the day's timeline: the time sits outside the card on the rail,
 * the way a printed schedule sets it.
 */
export function ActivityCard({ activity, index, favourite, onOpen, connected }: Props) {
  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.22, ease: [0.16, 1, 0.3, 1] } }}
      transition={{
        duration: 0.5,
        delay: index * 0.06,
        ease: [0.16, 1, 0.3, 1],
        // The entrance stagger (above) shouldn't also delay how a card
        // resettles when a sibling is added/removed — that reflow should
        // always be quick and undelayed regardless of this card's index.
        layout: { duration: 0.32, ease: [0.16, 1, 0.3, 1] },
      }}
      className="grid grid-cols-[3.5rem_1rem_minmax(0,1fr)] gap-x-3 sm:grid-cols-[5.5rem_1.5rem_minmax(0,1fr)] sm:gap-x-4"
    >
      <div className="pt-5 text-right">
        <p className="font-mono text-[0.75rem] leading-tight text-paper-50 sm:text-[0.8125rem]">
          {formatTime(activity.time)}
        </p>
        <p className="mt-1.5 font-mono text-[0.6875rem] text-haze-500">
          {formatDuration(activity.duration)}
        </p>
      </div>

      <div className="relative flex justify-center pt-6">
        <span className="z-10 size-2.5 shrink-0 rounded-full border border-gold-400/70 bg-ink-950" />
        {connected && (
          <span
            aria-hidden
            className="rail-line absolute top-9 bottom-[-1.5rem] w-px text-haze-500/70"
          />
        )}
      </div>

      <motion.button
        type="button"
        onClick={() => onOpen(activity)}
        whileHover={{ y: -2 }}
        whileTap={{ scale: 0.995 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className="group mb-6 flex w-full gap-4 rounded-[4px] border border-white/10 bg-white/4 p-3 text-left transition-[background-color,border-color,box-shadow] duration-250 hover:border-gold-400/40 hover:bg-white/7 hover:lift-dark sm:gap-5 sm:p-4"
      >
        <div className="plate grain size-16 shrink-0 rounded-[3px] sm:size-20">
          <img
            src={activity.image}
            alt=""
            aria-hidden
            loading="lazy"
            className="size-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-110"
          />
          <span className="absolute inset-0 z-20 grid place-items-center text-[1.375rem]" aria-hidden>
            {activity.glyph}
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2.5">
            <p className="eyebrow text-gold-400">{activity.category}</p>
            {favourite && (
              <span
                className="flex items-center gap-1 text-gold-300"
                title="Saved to favourites"
              >
                <Heart className="size-3 fill-current" strokeWidth={0} />
                <span className="sr-only">Saved to favourites</span>
              </span>
            )}
            {activity.fixed && (
              <span className="eyebrow text-haze-500/80">Fixed</span>
            )}
          </div>
          <h4 className="mt-2 text-[1rem] font-medium text-paper-50 sm:text-[1.0625rem]">
            {activity.title}
          </h4>

          <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[0.8125rem] text-haze-400">
            <span className="flex items-center gap-1.5">
              <MapPin className="size-3.5 shrink-0" strokeWidth={1.5} />
              <span className="truncate">{activity.location}</span>
            </span>
            {/* Duration lives on the rail to the left — not repeated here. */}
            <span className="font-mono text-haze-300">
              {costLabel(activity.cost, activity.verification)}
            </span>
            {/* A rating renders only when a named source stands behind it.
                Nothing in the current catalogue does, so nothing renders —
                which is the correct answer, not a missing feature. */}
            {activity.rating !== undefined && ratingIsShowable(activity.verification) && (
              <span className="flex items-center gap-1.5 font-mono text-haze-400">
                <Star className="size-3 shrink-0 fill-gold-400 text-gold-400" strokeWidth={0} />
                {activity.rating.toFixed(1)}
              </span>
            )}
          </div>
        </div>
      </motion.button>
    </motion.li>
  )
}

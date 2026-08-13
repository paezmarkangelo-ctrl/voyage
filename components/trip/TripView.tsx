'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { ArrowLeft } from 'lucide-react'
import { countActivities, findAlternatives } from '@/lib/itinerary'
import { JourneyRail } from '@/components/ui/JourneyRail'
import { ButtonLink, Arrow } from '@/components/ui/Button'
import { Notice } from '@/components/ui/Notice'
import { formatPeso, plate } from '@/lib/format'
import { formatRange } from '@/lib/dates'
import { travelStyles } from '@/lib/data/preferences'
import { DaySelector } from './DaySelector'
import { ItineraryTimeline } from './ItineraryTimeline'
import { ActivityDetail } from './ActivityDetail'
import { TripSidebar, TripSidebarMobile } from './TripSidebar'
import { useTripState } from './useTripState'

const TRIP_EASE = [0.16, 1, 0.3, 1] as const

export function TripView() {
  const {
    state,
    favourites,
    regenerating,
    replace,
    remove,
    regenerate,
    toggleFavourite,
    modifying,
    modifyMessage,
    canUndoModification,
    applyModification,
    undoModification,
  } = useTripState()
  const [activeDay, setActiveDay] = useState(1)
  const [open, setOpen] = useState<{ day: number; activityId: string } | null>(null)

  const itinerary = state.status === 'ready' ? state.itinerary : null

  // Regenerating can change how many days there are; never strand the selector.
  useEffect(() => {
    if (itinerary && activeDay > itinerary.days.length) setActiveDay(1)
  }, [itinerary, activeDay])

  const day = itinerary?.days.find((d) => d.day === activeDay) ?? itinerary?.days[0]

  const openActivity = useMemo(() => {
    if (!itinerary || !open) return null
    return (
      itinerary.days
        .find((d) => d.day === open.day)
        ?.activities.find((a) => a.id === open.activityId) ?? null
    )
  }, [itinerary, open])

  const alternatives = useMemo(() => {
    if (!itinerary || !open) return []
    return findAlternatives(itinerary, open.day, open.activityId)
  }, [itinerary, open])

  if (state.status === 'loading') return <TripSkeleton />
  if (state.status === 'error') return <TripError message={state.message} />
  if (!itinerary || !day) return <TripError message="This itinerary has no days in it." />

  const style = travelStyles.find((s) => s.id === itinerary.request.travelStyle)
  const travellers =
    itinerary.request.travelers.adults + itinerary.request.travelers.children

  const summary = [
    { value: String(itinerary.days.length), label: 'Days' },
    { value: String(countActivities(itinerary)), label: 'Activities' },
    { value: formatPeso(itinerary.estimatedCost.total), label: 'Estimated' },
    { value: String(travellers), label: travellers === 1 ? 'Traveller' : 'Travellers' },
  ]

  return (
    <div className="min-h-dvh bg-ink-950">
      <header className="relative isolate overflow-hidden pt-[4.5rem]">
        <div className="plate absolute inset-0 -z-10">
          <img
            src={plate(2400, 1200, itinerary.destination.tint)}
            alt=""
            aria-hidden
            className="size-full object-cover"
          />
        </div>
        <div className="horizon grain absolute inset-0 -z-10" />

        <div className="shell pt-12 pb-14 md:pt-16 md:pb-16">
          <Link
            href="/plan"
            className="group inline-flex items-center gap-2.5 text-[0.875rem] text-haze-400 transition-colors duration-200 hover:text-gold-300"
          >
            <ArrowLeft className="size-4 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-x-1" />
            Back to the builder
          </Link>

          <motion.p
            className="eyebrow mt-10 text-gold-400"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.1 }}
          >
            {state.isSample ? 'Example itinerary' : 'Your itinerary'}
          </motion.p>
          <motion.h1
            className="display mt-5 text-[clamp(2.5rem,7vw,5rem)] text-paper-50"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.18, ease: TRIP_EASE }}
          >
            {itinerary.title}
          </motion.h1>
          <motion.p
            className="mt-5 text-[1rem] text-haze-300"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3, ease: TRIP_EASE }}
          >
            {formatRange(itinerary.startDate, itinerary.endDate)} · {itinerary.days.length} days ·{' '}
            {style?.label} pace
          </motion.p>

          {state.isSample && (
            <Notice
              tone="dark"
              variant="info"
              className="mt-8 max-w-xl"
              message="This is the example trip. Answer six questions and we'll build one around how you travel."
              action={
                <Link
                  href="/plan"
                  className="eyebrow shrink-0 text-gold-300 underline-offset-4 hover:underline"
                >
                  Plan mine
                </Link>
              }
            />
          )}

          <JourneyRail
            className="mt-12 max-w-3xl"
            stops={itinerary.route.slice(0, 5).map((area) => {
              const n = itinerary.days.filter((d) => d.city === area).length
              return { city: area, note: `${n} ${n === 1 ? 'day' : 'days'}` }
            })}
          />

          <dl className="mt-14 grid grid-cols-2 gap-px overflow-hidden rounded-[4px] border border-white/10 bg-white/10 sm:grid-cols-4">
            {summary.map((stat, i) => (
              <motion.div
                key={stat.label}
                className="bg-ink-950/80 px-5 py-6 backdrop-blur-sm"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.42 + i * 0.06, ease: TRIP_EASE }}
              >
                <dt className="eyebrow text-haze-500">{stat.label}</dt>
                <dd className="display mt-3 text-[1.875rem] text-paper-50">{stat.value}</dd>
              </motion.div>
            ))}
          </dl>
        </div>
      </header>

      <div className="sticky top-[4.5rem] z-30 border-b border-white/8 bg-ink-950/90 backdrop-blur-xl">
        <div className="shell">
          <DaySelector days={itinerary.days} activeDay={day.day} onSelect={setActiveDay} />
        </div>
      </div>

      <div className="shell grid gap-12 pt-14 pb-32 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-14 lg:pb-24">
        <ItineraryTimeline
          day={day}
          favourites={favourites}
          onOpenActivity={(activity) => setOpen({ day: day.day, activityId: activity.id })}
        />
        <TripSidebar
          itinerary={itinerary}
          regenerating={regenerating}
          onRegenerate={regenerate}
          modifying={modifying}
          modifyMessage={modifyMessage}
          canUndoModification={canUndoModification}
          onModify={applyModification}
          onUndoModification={undoModification}
        />
      </div>

      <TripSidebarMobile
        itinerary={itinerary}
        regenerating={regenerating}
        onRegenerate={regenerate}
        modifying={modifying}
        modifyMessage={modifyMessage}
        canUndoModification={canUndoModification}
        onModify={applyModification}
        onUndoModification={undoModification}
      />

      <ActivityDetail
        activity={openActivity}
        alternatives={alternatives}
        isFavourite={Boolean(openActivity?.templateId && favourites.includes(openActivity.templateId))}
        onClose={() => setOpen(null)}
        onReplace={(templateId) => {
          if (!open) return
          replace(open.day, open.activityId, templateId)
          setOpen(null)
        }}
        onRemove={() => {
          if (!open) return
          remove(open.day, open.activityId)
          setOpen(null)
        }}
        onToggleFavourite={() => {
          if (openActivity?.templateId) toggleFavourite(openActivity.templateId)
        }}
      />
    </div>
  )
}

/** Shown for the tick between mount and reading the stored trip. */
function TripSkeleton() {
  return (
    <div className="min-h-dvh bg-ink-950 pt-[4.5rem]">
      <div className="shell py-20">
        <div className="h-3 w-32 animate-pulse rounded-full bg-white/8" />
        <div className="mt-8 h-14 w-2/3 animate-pulse rounded-[4px] bg-white/8" />
        <div className="mt-6 h-4 w-64 animate-pulse rounded-full bg-white/6" />
        <div className="mt-14 grid grid-cols-2 gap-px overflow-hidden rounded-[4px] border border-white/10 bg-white/10 sm:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-24 animate-pulse bg-ink-900" />
          ))}
        </div>
        <p className="eyebrow mt-10 text-haze-500">Loading your trip…</p>
      </div>
    </div>
  )
}

function TripError({ message }: { message: string }) {
  return (
    <div className="relative grid min-h-dvh place-items-center bg-ink-950 pt-[4.5rem]">
      <div className="horizon grain pointer-events-none absolute inset-0" />
      <div className="shell relative max-w-xl py-24 text-center">
        <p className="eyebrow text-gold-400">No itinerary yet</p>
        <h1 className="display mt-6 text-[clamp(2.25rem,6vw,4rem)] text-paper-50">
          Nothing to show here.
        </h1>
        <p className="mx-auto mt-6 max-w-md text-[1.0625rem] leading-[1.7] text-haze-300">
          {message}
        </p>
        <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <ButtonLink href="/plan" size="lg">
            Plan a trip <Arrow />
          </ButtonLink>
          <ButtonLink href="/" variant="ghost" size="lg">
            Back home
          </ButtonLink>
        </div>
      </div>
    </div>
  )
}

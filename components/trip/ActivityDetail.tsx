'use client'

import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, Heart, Info, RefreshCw, Star, Trash2, X } from 'lucide-react'
import type { Activity, ActivityTemplate, Verification } from '@/lib/types'
import {
  confidenceOf,
  costLabel,
  cx,
  formatDuration,
  formatTime,
  ratingIsShowable,
} from '@/lib/format'
import { useMediaQuery } from '@/lib/useMediaQuery'

type Props = {
  activity: Activity | null
  /** Ranked stand-ins for this slot, from `findAlternatives`. */
  alternatives: ActivityTemplate[]
  isFavourite: boolean
  onClose: () => void
  onReplace: (templateId: string) => void
  onRemove: () => void
  onToggleFavourite: () => void
}

/**
 * Side drawer on desktop, bottom sheet on mobile.
 *
 * Replace opens a second pane inside the same panel rather than a nested
 * modal — you are still looking at the same slot in the day, just choosing
 * what goes in it.
 */
export function ActivityDetail({
  activity,
  alternatives,
  isFavourite,
  onClose,
  onReplace,
  onRemove,
  onToggleFavourite,
}: Props) {
  const isDesktop = useMediaQuery('(min-width: 640px)')
  const panelRef = useRef<HTMLDivElement>(null)
  const [choosing, setChoosing] = useState(false)
  // Read inside the key handler without making the listener depend on it.
  // Calling `onClose` from inside a `setChoosing` updater would be a parent
  // setState during this component's render.
  const choosingRef = useRef(choosing)
  choosingRef.current = choosing

  useEffect(() => {
    if (!activity) {
      setChoosing(false)
      return
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      // Escape backs out of the replace pane first, then closes the drawer.
      if (choosingRef.current) setChoosing(false)
      else onClose()
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    panelRef.current?.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [activity, onClose])

  const canEdit = Boolean(activity && !activity.fixed)
  const showRating =
    activity?.rating !== undefined && ratingIsShowable(activity?.verification)
  const costVerified = confidenceOf(activity?.verification, 'cost') === 'verified'

  return (
    <AnimatePresence>
      {activity && (
        <div className="fixed inset-0 z-70">
          <motion.div
            className="absolute inset-0 bg-ink-950/70 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={onClose}
          />

          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label={activity.title}
            tabIndex={-1}
            className="absolute right-0 bottom-0 left-0 flex max-h-[88dvh] flex-col overflow-hidden rounded-t-[6px] border-t border-white/12 bg-ink-900 outline-none sm:top-0 sm:left-auto sm:max-h-none sm:w-[27rem] sm:rounded-none sm:rounded-l-[6px] sm:border-t-0 sm:border-l"
            initial={isDesktop ? { x: '100%' } : { y: '100%' }}
            animate={isDesktop ? { x: 0 } : { y: 0 }}
            exit={isDesktop ? { x: '100%' } : { y: '100%' }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="plate grain relative h-44 shrink-0 sm:h-56">
              <img src={activity.image} alt="" aria-hidden className="size-full object-cover" />
              <span
                className="absolute inset-0 z-20 grid place-items-center text-[3rem]"
                aria-hidden
              >
                {activity.glyph}
              </span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close activity details"
                className="absolute top-4 right-4 z-30 grid size-9 place-items-center rounded-full border border-white/15 bg-ink-950/60 text-paper-100 backdrop-blur-md transition-colors duration-200 hover:border-gold-400/60 hover:text-gold-300"
              >
                <X className="size-4" strokeWidth={1.75} />
              </button>
              <span className="eyebrow absolute bottom-4 left-5 z-20 text-gold-300">
                {activity.category} · {formatTime(activity.time)}
              </span>
            </div>

            <AnimatePresence mode="wait" initial={false}>
              {choosing ? (
                <motion.div
                  key="alternatives"
                  initial={{ opacity: 0, x: 24 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 24 }}
                  transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                  className="min-h-0 flex-1 overflow-y-auto p-6 sm:p-7"
                >
                  <button
                    type="button"
                    onClick={() => setChoosing(false)}
                    className="group inline-flex items-center gap-2 text-[0.875rem] text-haze-400 transition-colors duration-200 hover:text-gold-300"
                  >
                    <ArrowLeft className="size-4 transition-transform duration-300 group-hover:-translate-x-1" />
                    Back
                  </button>

                  <h2 className="display mt-6 text-[1.75rem] text-paper-50">
                    Replace {activity.title}
                  </h2>
                  <p className="mt-2 text-[0.9375rem] text-haze-400">
                    {/* The shortlist relaxes its constraints when a city's
                        catalogue runs thin, so this cannot promise more than
                        "these fit the slot". */}
                    {alternatives.length > 0
                      ? 'Other things that fit this slot in your day.'
                      : 'Nothing else in the catalogue fits this slot yet.'}
                  </p>

                  <ul className="mt-6 space-y-2.5">
                    {alternatives.map((option) => (
                      <li key={option.id}>
                        <button
                          type="button"
                          onClick={() => onReplace(option.id)}
                          className="group flex w-full items-start gap-4 rounded-[4px] border border-white/12 bg-white/4 p-4 text-left transition-[background-color,border-color] duration-200 hover:border-gold-400/45 hover:bg-white/8"
                        >
                          <span aria-hidden className="mt-0.5 text-[1.25rem] leading-none">
                            {option.glyph}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-[0.9375rem] font-medium text-paper-50">
                              {option.name}
                            </span>
                            <span className="mt-1 block text-[0.8125rem] text-haze-400">
                              {option.area}
                            </span>
                            <span className="mt-2 block font-mono text-[0.75rem] text-haze-300">
                              {formatDuration(option.durationMinutes)} ·{' '}
                              {costLabel(option.priceLabel, option.verification)}
                            </span>
                          </span>
                          <span className="eyebrow shrink-0 pt-1 text-haze-500 transition-colors duration-200 group-hover:text-gold-300">
                            Swap
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </motion.div>
              ) : (
                <motion.div
                  key="detail"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0, x: -24 }}
                  transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                  className="min-h-0 flex-1 overflow-y-auto p-6 sm:p-7"
                >
                  <h2 className="display text-[2rem] text-paper-50">{activity.title}</h2>
                  <p className="mt-2 text-[0.9375rem] text-haze-400">{activity.location}</p>

                  {/* A rating needs a named source behind it, and transit legs
                      have no rating at all — drop the column either way rather
                      than printing an empty star. */}
                  <dl
                    className={cx(
                      'mt-6 grid gap-px overflow-hidden rounded-[4px] border border-white/10 bg-white/8',
                      showRating ? 'grid-cols-3' : 'grid-cols-2',
                    )}
                  >
                    {showRating && activity.rating !== undefined && (
                      <Stat
                        label="Rating"
                        value={activity.rating.toFixed(1)}
                        icon={
                          <Star className="size-3.5 fill-gold-400 text-gold-400" strokeWidth={0} />
                        }
                      />
                    )}
                    <Stat label="Duration" value={formatDuration(activity.duration)} />
                    {/* Never a bare "Cost" heading over a figure Voyage guessed. */}
                    <Stat
                      label={costVerified ? 'Cost' : 'Estimated cost'}
                      value={activity.cost}
                    />
                  </dl>

                  <p className="mt-7 text-[0.9375rem] leading-[1.75] text-haze-300">
                    {activity.description}
                  </p>

                  {activity.travelMinutes > 0 && (
                    <p className="eyebrow mt-6 text-haze-500">
                      Estimated travel · ~{activity.travelMinutes} min before this
                    </p>
                  )}

                  <VerificationNote verification={activity.verification} />

                  {activity.fixed && (
                    <p className="mt-8 rounded-[3px] border border-white/10 bg-white/4 px-4 py-3 text-[0.875rem] text-haze-400">
                      Flights, transfers, and check-in are fixed points. Everything
                      around them can be changed.
                    </p>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {!choosing && (
              <div className="shrink-0 border-t border-white/10 bg-ink-850 p-5">
                <div className="grid grid-cols-2 gap-2.5">
                  <Action
                    icon={<RefreshCw className="size-4" strokeWidth={1.6} />}
                    label="Replace"
                    disabled={!canEdit || alternatives.length === 0}
                    onClick={() => setChoosing(true)}
                  />
                  <Action
                    icon={<Trash2 className="size-4" strokeWidth={1.6} />}
                    label="Remove"
                    disabled={!canEdit}
                    onClick={onRemove}
                  />
                </div>
                <button
                  type="button"
                  onClick={onToggleFavourite}
                  disabled={!activity.templateId}
                  aria-pressed={isFavourite}
                  className={cx(
                    'group mt-2.5 flex h-11 w-full items-center justify-center gap-2.5 rounded-[3px] text-[0.9375rem] font-medium transition-colors duration-200 disabled:pointer-events-none disabled:opacity-40',
                    isFavourite
                      ? 'bg-gold-400 text-ink-950 hover:bg-gold-300'
                      : 'border border-gold-400/40 bg-gold-400/10 text-gold-200 hover:border-gold-400/70 hover:bg-gold-400/16',
                  )}
                >
                  <Heart
                    className={cx(
                      'size-4 transition-transform duration-300 ease-spring group-hover:scale-115',
                      isFavourite && 'fill-current',
                    )}
                    strokeWidth={1.8}
                  />
                  {isFavourite ? 'Saved to favourites' : 'Add to favourites'}
                </button>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}

/**
 * Provenance, stated plainly and quietly.
 *
 * `docs/DATA-INTEGRITY.md` asks for this to be findable rather than loud —
 * Voyage is a travel product, not a research database — so it sits at the foot
 * of the panel in the same register as the rest of the small print.
 */
function VerificationNote({ verification }: { verification: Verification }) {
  const verified = verification.status === 'verified'

  const body = verified
    ? `Checked against ${verification.sourceName ?? 'a named source'}${
        verification.verifiedAt ? ` on ${verification.verifiedAt}` : ''
      }.`
    : verification.status === 'estimated'
      ? 'Voyage worked this out for your plan. Times and costs are estimates, not bookings.'
      : "Voyage hasn't verified this listing against a source. Costs and travel times are our estimates, and we don't show opening hours because we don't have them."

  return (
    <div className="mt-8 border-t border-white/10 pt-5">
      <p className="flex items-start gap-2.5 text-[0.8125rem] leading-relaxed text-haze-500">
        <Info className="mt-0.5 size-3.5 shrink-0" strokeWidth={1.6} aria-hidden />
        <span>
          <span className="eyebrow mr-2 text-haze-400">
            {verified ? 'Verified' : verification.status === 'estimated' ? 'Estimated' : 'Unverified'}
          </span>
          {body}
          {verification.sourceUrl && (
            <>
              {' '}
              <a
                href={verification.sourceUrl}
                target="_blank"
                rel="noreferrer noopener"
                className="text-gold-300 underline decoration-gold-400/40 underline-offset-2 transition-colors duration-200 hover:text-gold-200 focus-visible:text-gold-200"
              >
                Source
              </a>
            </>
          )}
        </span>
      </p>
    </div>
  )
}

function Stat({
  label,
  value,
  icon,
}: {
  label: string
  value: string
  icon?: React.ReactNode
}) {
  return (
    <div className="bg-ink-900 px-3 py-4 text-center">
      <dt className="eyebrow text-haze-500">{label}</dt>
      <dd className="mt-2.5 flex items-center justify-center gap-1.5 font-mono text-[0.8125rem] text-paper-50">
        {icon}
        {value}
      </dd>
    </div>
  )
}

function Action({
  icon,
  label,
  disabled,
  onClick,
}: {
  icon: React.ReactNode
  label: string
  disabled?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex h-11 items-center justify-center gap-2 rounded-[3px] border border-white/12 text-[0.9375rem] text-paper-100 transition-colors duration-200 hover:border-white/28 hover:bg-white/6 disabled:pointer-events-none disabled:opacity-35"
    >
      {icon}
      {label}
    </button>
  )
}

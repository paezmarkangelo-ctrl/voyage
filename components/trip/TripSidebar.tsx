'use client'

import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  AlertTriangle,
  Bookmark,
  ChevronUp,
  Download,
  RefreshCw,
  Share2,
  Sparkles,
} from 'lucide-react'
import type { Itinerary } from '@/lib/types'
import { PreferenceChip } from '@/components/ui/PreferenceChip'
import { countActivities } from '@/lib/itinerary'
import { travelStyles } from '@/lib/data/preferences'
import { loadGenerationSource, type GenerationSource } from '@/lib/storage/trip'
import { cx, formatPeso } from '@/lib/format'
import { ModifyTripSection } from './ModifyTripSection'
import type { ModifyMessage } from './useTripState'

type Props = {
  itinerary: Itinerary
  regenerating: boolean
  onRegenerate: () => void
  modifying: boolean
  modifyMessage: ModifyMessage | null
  canUndoModification: boolean
  onModify: (instruction: string) => void
  onUndoModification: () => void
}

function SidebarBody({
  itinerary,
  regenerating,
  onRegenerate,
  modifying,
  modifyMessage,
  canUndoModification,
  onModify,
  onUndoModification,
}: Props) {
  const [showBreakdown, setShowBreakdown] = useState(false)
  const [source, setSource] = useState<GenerationSource | null>(null)
  const cost = itinerary.estimatedCost
  const style = travelStyles.find((s) => s.id === itinerary.request.travelStyle)

  // Re-read after every build or regenerate — `generatedAt` changes each time.
  useEffect(() => {
    setSource(loadGenerationSource())
  }, [itinerary.generatedAt])

  const stats = [
    { label: 'Days', value: String(itinerary.days.length) },
    { label: 'Activities', value: String(countActivities(itinerary)) },
    { label: 'Estimated trip cost', value: formatPeso(cost.total) },
  ]

  const breakdown = [
    { label: 'Accommodation', value: cost.accommodation },
    { label: 'Food', value: cost.food },
    { label: 'Activities', value: cost.activities },
    { label: 'Transport', value: cost.transport },
  ]

  return (
    <>
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="display text-[1.75rem] text-paper-50">Your trip</h2>
        <span className="eyebrow text-haze-500">{style?.label}</span>
      </div>

      <dl className="mt-6 space-y-px overflow-hidden rounded-[4px] border border-white/10 bg-white/8">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="flex items-baseline justify-between bg-ink-900 px-4 py-3.5"
          >
            <dt className="text-[0.875rem] text-haze-400">{stat.label}</dt>
            <dd className="font-mono text-[0.9375rem] text-paper-50">{stat.value}</dd>
          </div>
        ))}
      </dl>

      <BudgetNote itinerary={itinerary} />
      <SourceNote source={source} />

      <button
        type="button"
        onClick={() => setShowBreakdown((v) => !v)}
        aria-expanded={showBreakdown}
        className="eyebrow mt-3 flex w-full items-center justify-between text-haze-500 transition-colors duration-200 hover:text-gold-300"
      >
        {showBreakdown ? 'Hide breakdown' : 'Estimated cost breakdown'}
        <ChevronUp
          className={cx(
            'size-3.5 transition-transform duration-300',
            !showBreakdown && 'rotate-180',
          )}
          strokeWidth={2}
        />
      </button>

      <AnimatePresence initial={false}>
        {showBreakdown && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden"
          >
            <dl className="mt-4 border-t border-white/10 pt-4">
              {breakdown.map((row) => (
                <div key={row.label} className="flex items-baseline justify-between py-1.5">
                  <dt className="text-[0.8125rem] text-haze-400">{row.label}</dt>
                  <dd className="font-mono text-[0.8125rem] text-haze-200">
                    {formatPeso(row.value)}
                  </dd>
                </div>
              ))}
              <div className="mt-2 flex items-baseline justify-between border-t border-white/10 pt-3">
                <dt className="eyebrow text-haze-500">Total</dt>
                <dd className="font-mono text-[0.9375rem] text-gold-300">
                  {formatPeso(cost.total)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between pt-1.5">
                <dt className="text-[0.8125rem] text-haze-400">Per person</dt>
                <dd className="font-mono text-[0.8125rem] text-haze-200">
                  {formatPeso(cost.perPerson)}
                </dd>
              </div>
            </dl>
            <p className="mt-4 text-[0.8125rem] leading-relaxed text-haze-500">
              Every figure here is Voyage&rsquo;s own estimate, per person{' '}
              {formatPeso(cost.perPerson)} against your {formatPeso(cost.target)}.
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mt-7">
        <h3 className="eyebrow text-haze-500">Trip preferences</h3>
        <div className="mt-4 flex flex-wrap gap-2">
          {itinerary.request.interests.map((interest) => (
            <PreferenceChip
              key={interest.id}
              label={interest.label}
              glyph={interest.glyph}
              size="sm"
              readOnly
            />
          ))}
          {style && <PreferenceChip label={style.label} size="sm" readOnly />}
        </div>
      </div>

      <ModifyTripSection
        itinerary={itinerary}
        modifying={modifying}
        modifyMessage={modifyMessage}
        canUndo={canUndoModification}
        onApply={onModify}
        onUndo={onUndoModification}
      />

      <div className="mt-8 space-y-2.5">
        <button
          type="button"
          onClick={onRegenerate}
          disabled={regenerating}
          className="flex h-11 w-full items-center gap-3 rounded-[3px] border border-gold-400/40 bg-gold-400/10 px-4 text-[0.9375rem] text-gold-200 transition-colors duration-200 hover:border-gold-400/70 hover:bg-gold-400/16 disabled:cursor-wait disabled:opacity-60"
        >
          <RefreshCw
            className={cx('size-4', regenerating && 'animate-spin')}
            strokeWidth={1.6}
          />
          {regenerating ? 'Rebuilding…' : 'Regenerate trip'}
        </button>
        <SidebarAction icon={<Share2 className="size-4" strokeWidth={1.6} />} label="Share trip" />
        <SidebarAction icon={<Bookmark className="size-4" strokeWidth={1.6} />} label="Save trip" />
        <SidebarAction icon={<Download className="size-4" strokeWidth={1.6} />} label="Export" />
      </div>

      <p className="eyebrow mt-6 text-haze-500/70">
        Share, save, and export arrive in Phase 3
      </p>
    </>
  )
}

/**
 * What the budget constraint did, stated plainly.
 *
 * Over budget is never hidden: the gap is named, and the suggestions are the
 * costed levers that would close it. Gold rather than red — this is a planning
 * fact, not an emergency.
 */
function BudgetNote({ itinerary }: { itinerary: Itinerary }) {
  const budget = itinerary.budget
  const traded = budget.swapped + budget.removed

  if (budget.status === 'over_budget') {
    return (
      <div className="mt-3 rounded-[3px] border border-gold-400/30 bg-gold-400/8 px-4 py-3.5">
        <p className="eyebrow flex items-center gap-2 text-gold-300">
          <AlertTriangle className="size-3.5" strokeWidth={1.8} />
          Over your budget
        </p>
        <p className="mt-2.5 text-[0.8125rem] leading-relaxed text-haze-300">
          About {formatPeso(budget.difference)} each above your{' '}
          {formatPeso(budget.targetBudget)}.{' '}
          {traded > 0
            ? 'Voyage already traded down everything it could without gutting the trip.'
            : 'Even the cheapest version of this trip costs more than that.'}
        </p>
        {budget.suggestions.length > 0 && (
          <ul className="mt-3 space-y-1.5">
            {budget.suggestions.map((suggestion) => (
              <li
                key={suggestion}
                className="flex gap-2 text-[0.8125rem] leading-relaxed text-haze-400"
              >
                <span aria-hidden className="text-gold-400/70">
                  ·
                </span>
                {suggestion}
              </li>
            ))}
          </ul>
        )}
      </div>
    )
  }

  if (traded === 0) return null

  return (
    <p className="mt-3 text-[0.8125rem] leading-relaxed text-haze-500">
      Kept inside your {formatPeso(budget.targetBudget)} each — Voyage traded{' '}
      {traded === 1 ? 'one choice' : `${traded} choices`} down to get there.
    </p>
  )
}

/**
 * Fallback transparency, per `docs/DATA-INTEGRITY.md`'s spirit: never hide
 * that a trip came from the deterministic engine rather than the AI planner,
 * but say so quietly and without exposing why (no API errors, no provider
 * names) — a traveller doesn't need the reason, just the honesty.
 */
function SourceNote({ source }: { source: GenerationSource | null }) {
  if (source !== 'fallback' && source !== 'offline') return null
  return (
    <p className="mt-3 flex items-center gap-2 text-[0.8125rem] text-haze-500/80">
      <Sparkles className="size-3.5 shrink-0" strokeWidth={1.6} />
      Voyage used its backup planner for this trip.
    </p>
  )
}

function SidebarAction({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <button
      type="button"
      className="flex h-11 w-full items-center gap-3 rounded-[3px] border border-white/12 px-4 text-[0.9375rem] text-paper-100 transition-colors duration-200 hover:border-gold-400/50 hover:bg-white/6 hover:text-gold-200"
    >
      {icon}
      {label}
    </button>
  )
}

/** Sticky rail on desktop. */
export function TripSidebar(props: Props) {
  return (
    <aside className="hidden lg:block">
      {/* Clears the navbar (4.5rem) and the sticky day bar beneath it. */}
      <motion.div
        className="sticky top-38 rounded-[4px] border border-white/10 bg-ink-900/70 p-6 backdrop-blur-xl"
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
      >
        <SidebarBody {...props} />
      </motion.div>
    </aside>
  )
}

/** Collapsible bottom sheet on mobile and tablet. */
export function TripSidebarMobile(props: Props) {
  const [open, setOpen] = useState(false)
  const { itinerary } = props

  return (
    <div className="lg:hidden">
      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed inset-0 z-50 bg-ink-950/70 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={() => setOpen(false)}
          />
        )}
      </AnimatePresence>

      <div className="fixed inset-x-0 bottom-0 z-50">
        <AnimatePresence initial={false}>
          {open && (
            <motion.div
              key="sheet"
              initial={{ height: 0 }}
              animate={{ height: 'auto' }}
              exit={{ height: 0 }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className="overflow-hidden border-t border-white/10 bg-ink-900"
            >
              <div className="max-h-[65dvh] overflow-y-auto px-5 pt-6 pb-6">
                <SidebarBody {...props} />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="flex h-16 w-full items-center justify-between gap-4 border-t border-white/10 bg-ink-850/95 px-5 backdrop-blur-xl"
        >
          <span className="flex flex-col items-start">
            <span className="eyebrow text-haze-500">Your trip</span>
            <span className="mt-1.5 text-[0.9375rem] text-paper-50">
              {itinerary.days.length} days · {countActivities(itinerary)} activities · est.{' '}
              {formatPeso(itinerary.estimatedCost.total)}
            </span>
          </span>
          <ChevronUp
            className={cx(
              'size-5 shrink-0 text-haze-300 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]',
              open && 'rotate-180',
            )}
            strokeWidth={1.5}
          />
        </button>
      </div>
    </div>
  )
}

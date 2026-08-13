'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { getDestination } from '@/lib/data/destinations'
import { builderSteps } from '@/lib/data/preferences'
import { daysBetween } from '@/lib/dates'
import { cx, pad } from '@/lib/format'
import {
  initialBuilderState,
  toTripRequest,
  travellerCount,
  type BuilderState,
} from '@/lib/builder/state'
import { canAdvance, firstIncompleteStep, issueForStep } from '@/lib/builder/validation'
import { ItineraryError } from '@/lib/itinerary'
import { planTrip, type PlanTripResult } from '@/lib/ai/planTrip'
import { loadBuilderState, saveBuilderState, saveGenerationResult } from '@/lib/storage/trip'
import { Notice } from '@/components/ui/Notice'
import { ProgressSteps } from './ProgressSteps'
import { DestinationSelector } from './DestinationSelector'
import { DateSelector } from './DateSelector'
import { TravelerSelector } from './TravelerSelector'
import { TravelStyleSelector } from './TravelStyleSelector'
import { InterestSelector } from './InterestSelector'
import { BudgetSelector } from './BudgetSelector'
import { TripSummary } from './TripSummary'
import { BuildingOverlay } from './BuildingOverlay'

export type { BuilderState }

/** Index `builderSteps.length` is the review screen. */
const SUMMARY = builderSteps.length

export function TripBuilder() {
  const router = useRouter()
  const [state, setState] = useState<BuilderState>(initialBuilderState)
  const [step, setStep] = useState(0)
  const [furthest, setFurthest] = useState(0)
  const [direction, setDirection] = useState(1)
  /** Steps where Continue has been pressed — validation stays quiet until then. */
  const [attempted, setAttempted] = useState<number[]>([])
  const [building, setBuilding] = useState(false)
  const [tripReady, setTripReady] = useState(false)
  const [buildError, setBuildError] = useState<string | null>(null)
  const pending = useRef<PlanTripResult | null>(null)

  // Restore after mount rather than in the initial state, so the server and
  // the first client render agree.
  const [restored, setRestored] = useState(false)
  useEffect(() => {
    const saved = loadBuilderState()
    if (saved) setState((s) => ({ ...s, ...saved }))
    setRestored(true)
  }, [])

  useEffect(() => {
    if (restored) saveBuilderState(state)
  }, [state, restored])

  const patch = useCallback(
    (next: Partial<BuilderState>) => setState((s) => ({ ...s, ...next })),
    [],
  )

  const destination = useMemo(
    () => getDestination(state.destinationId),
    [state.destinationId],
  )
  const nights = daysBetween(state.departure, state.ret)
  const tripDays = nights + 1
  const travelers = travellerCount(state)

  const stepIssue = step < SUMMARY ? issueForStep(step, state) : null
  const showIssue = attempted.includes(step) ? stepIssue : null

  function goTo(next: number) {
    const clamped = Math.max(0, Math.min(SUMMARY, next))
    setDirection(clamped > step ? 1 : -1)
    setStep(clamped)
    setFurthest((f) => Math.max(f, clamped))
    setBuildError(null)
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  function handleContinue() {
    if (!canAdvance(step, state)) {
      setAttempted((a) => (a.includes(step) ? a : [...a, step]))
      return
    }
    goTo(step + 1)
  }

  async function handleBuild() {
    // A guard, not just a disabled button: the button's disabled state can
    // lag one paint frame behind a double-click or a held Enter key, and
    // this is the one place that actually decides whether a second
    // `planTrip()` call goes out.
    if (building) return

    setBuildError(null)

    const incomplete = firstIncompleteStep(state)
    if (incomplete !== null) {
      setAttempted((a) => (a.includes(incomplete) ? a : [...a, incomplete]))
      goTo(incomplete)
      return
    }

    const request = toTripRequest(state)
    if (!request) {
      setBuildError('Something in your brief is missing. Check the steps above and try again.')
      return
    }

    setTripReady(false)
    setBuilding(true)

    try {
      // Held in a ref rather than written to storage here — `handleBuilt`
      // writes the itinerary and its generation source together, in one
      // pass, once the overlay's own animation has also finished. Writing
      // either half here, ahead of that, is exactly how the two could end up
      // out of sync (see `saveGenerationResult`'s doc comment).
      pending.current = await planTrip(request)
      setTripReady(true)
    } catch (error) {
      pending.current = null
      setBuilding(false)
      setBuildError(
        error instanceof ItineraryError
          ? error.message
          : 'We could not build this trip. Change something in your brief and try again.',
      )
    }
  }

  const handleBuilt = useCallback(() => {
    const result = pending.current
    if (!result) {
      setBuilding(false)
      setBuildError('We could not build this trip. Try again in a moment.')
      return
    }
    saveGenerationResult(result.itinerary, result.source)
    router.push('/trip')
  }, [router])

  const screens: Record<number, React.ReactNode> = {
    0: (
      <DestinationSelector
        selectedId={state.destinationId}
        query={state.query}
        onQueryChange={(query) => patch({ query })}
        onSelect={(destinationId) => patch({ destinationId })}
      />
    ),
    1: (
      <DateSelector
        departure={state.departure}
        ret={state.ret}
        flexible={state.flexible}
        onChange={patch}
        onFlexibleChange={(flexible) => patch({ flexible })}
      />
    ),
    2: (
      <TravelerSelector
        typeId={state.travelerType}
        adults={state.adults}
        children={state.children}
        onTypeChange={(travelerType) => patch({ travelerType })}
        onCountChange={patch}
      />
    ),
    3: <TravelStyleSelector value={state.style} onChange={(style) => patch({ style })} />,
    4: (
      <InterestSelector
        selected={state.interests}
        onToggle={(id) =>
          patch({
            interests: state.interests.includes(id)
              ? state.interests.filter((i) => i !== id)
              : [...state.interests, id],
          })
        }
      />
    ),
    5: (
      <BudgetSelector
        amount={state.budget}
        accommodation={state.accommodation}
        travelers={travelers}
        days={tripDays}
        onAmountChange={(budget) => patch({ budget })}
        onAccommodationChange={(accommodation) => patch({ accommodation })}
      />
    ),
    [SUMMARY]: (
      <TripSummary
        state={state}
        destination={destination}
        days={tripDays}
        nights={nights}
        error={buildError}
        building={building}
        onEdit={goTo}
        onBuild={handleBuild}
      />
    ),
  }

  return (
    <div className="min-h-dvh bg-paper-100 pt-[4.5rem] text-ink-900">
      <div className="shell pt-12 pb-14 md:pt-16">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow text-gold-600">Trip builder</p>
            <h1 className="display mt-4 text-[clamp(2rem,4.5vw,3rem)] text-ink-900">
              Plan your trip
            </h1>
          </div>
          <p className="eyebrow text-ink-900/40">
            {step === SUMMARY ? 'Review' : `Step ${pad(step + 1)} of ${pad(SUMMARY)}`}
          </p>
        </div>

        <div className="mt-12">
          <ProgressSteps
            current={Math.min(step, SUMMARY - 1)}
            furthest={furthest}
            onSelect={goTo}
          />
        </div>
      </div>

      <div className="shell pb-40 md:pb-32">
        <AnimatePresence mode="wait" initial={false} custom={direction}>
          <motion.div
            key={step}
            custom={direction}
            initial={{ opacity: 0, x: direction * 28 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: direction * -28 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          >
            {screens[step]}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Step navigation. Docked to the bottom so it is always reachable. */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-ink-900/10 bg-paper-50/92 backdrop-blur-xl">
        <div className="shell">
          <Notice message={showIssue} className="mt-3" />

          <div className="flex h-20 items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => goTo(step - 1)}
              disabled={step === 0}
              className="group inline-flex items-center gap-2.5 text-[0.9375rem] text-ink-700 transition-colors duration-200 hover:text-ink-900 disabled:pointer-events-none disabled:opacity-30"
            >
              <ArrowLeft className="size-4 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-x-1" />
              Back
            </button>

            <div className="hidden items-center gap-2 sm:flex" aria-hidden>
              {Array.from({ length: SUMMARY + 1 }).map((_, i) => (
                <span
                  key={i}
                  className={cx(
                    'h-1 rounded-full transition-all duration-400 ease-[cubic-bezier(0.16,1,0.3,1)]',
                    i === step ? 'w-6 bg-gold-500' : 'w-1.5 bg-ink-900/20',
                  )}
                />
              ))}
            </div>

            {step === SUMMARY ? (
              // The build action lives in the page itself; repeating it here
              // would put two identical CTAs a few hundred pixels apart.
              <span className="eyebrow text-ink-900/35">Brief complete</span>
            ) : (
              <button
                type="button"
                onClick={handleContinue}
                aria-disabled={Boolean(stepIssue)}
                className={cx(
                  'group inline-flex h-11 items-center gap-2.5 rounded-[3px] px-6 text-[0.9375rem] font-medium transition-[background-color,transform,opacity] duration-200',
                  stepIssue
                    ? 'bg-ink-900/25 text-paper-50/70'
                    : 'bg-ink-900 text-paper-50 hover:-translate-y-0.5 hover:bg-ink-800',
                )}
              >
                {step === SUMMARY - 1 ? 'Review trip' : 'Continue'}
                <ArrowRight className="size-4 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-1" />
              </button>
            )}
          </div>
        </div>
      </div>

      <BuildingOverlay
        open={building}
        ready={tripReady}
        destination={destination?.name ?? 'Your trip'}
        onComplete={handleBuilt}
      />
    </div>
  )
}

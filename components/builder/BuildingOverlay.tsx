'use client'

import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check } from 'lucide-react'
import { cx } from '@/lib/format'

const STAGES = [
  'Reading your preferences',
  'Finding experiences',
  'Planning your days',
  'Checking your budget',
  'Checking your itinerary',
]

/** Each of the first stages lands this many ms after the last. */
const BEAT = 280

/**
 * What to say the longer the final stage runs, once it's clear this request
 * is taking real time rather than the usual couple of seconds. These are
 * honest about what the app actually knows — elapsed time — not a claim that
 * any one of them corresponds to a specific thing happening on the server
 * right now; nothing here is invented progress. Each fires once, in order,
 * for as long as the wait lasts; the last one is deliberately the final word
 * rather than a message that goes stale after 90 more seconds of nothing new.
 */
const LONG_WAIT_MESSAGES = [
  {
    afterMs: 3000,
    text: "Putting your trip together — this one's using AI, so it can take a few seconds longer.",
  },
  { afterMs: 12_000, text: 'Balancing your days — worth the extra few seconds.' },
  {
    afterMs: 35_000,
    text: 'Taking a little longer than usual — some trips need an extra pass to get right.',
  },
]

type Props = {
  open: boolean
  destination: string
  /** True once planning has actually finished — success or failure alike. */
  ready: boolean
  /** Fires once, after both the stage animation and `ready` are true. */
  onComplete: () => void
}

/**
 * The pause between pressing Build and seeing the trip.
 *
 * The first stages run on a fixed, reassuring cadence regardless of network
 * speed — real planning has barely started by the time they finish. Only the
 * last stage waits on the actual request: if the AI answers quickly it barely
 * shows, and if it's slow, the interface keeps saying so — with a message
 * that changes as the wait grows, rather than one static line sitting there
 * unchanged whether the real wait is 5 seconds or 90.
 */
export function BuildingOverlay({ open, destination, ready, onComplete }: Props) {
  const [stage, setStage] = useState(0)
  const [waitTier, setWaitTier] = useState(0)

  useEffect(() => {
    if (!open) {
      setStage(0)
      setWaitTier(0)
      return
    }

    const timers = STAGES.slice(0, -1).map((_, i) =>
      setTimeout(() => setStage(i + 1), BEAT * (i + 1)),
    )
    return () => timers.forEach(clearTimeout)
  }, [open])

  const onFinalStage = stage >= STAGES.length - 1

  useEffect(() => {
    if (!open || !onFinalStage) return
    const timers = LONG_WAIT_MESSAGES.map((message, i) =>
      setTimeout(() => setWaitTier(i + 1), message.afterMs),
    )
    return () => timers.forEach(clearTimeout)
  }, [open, onFinalStage])

  useEffect(() => {
    if (!open || !onFinalStage || !ready) return
    const done = setTimeout(onComplete, 320)
    return () => clearTimeout(done)
  }, [open, onFinalStage, ready, onComplete])

  const completed = ready ? STAGES.length : stage

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-90 grid place-items-center bg-ink-950"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          role="status"
          aria-live="polite"
        >
          <div className="horizon grain pointer-events-none absolute inset-0" />

          <div className="shell relative max-w-lg text-center">
            <motion.p
              className="eyebrow text-gold-400"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.1 }}
            >
              Building your trip
            </motion.p>

            <motion.h2
              className="display mt-6 text-[clamp(2rem,6vw,3.25rem)] text-paper-50"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            >
              {destination} is <span className="text-gold-300 italic">taking shape</span>
            </motion.h2>

            {/* The rail again, ticking through the work. */}
            <ol className="mx-auto mt-12 max-w-xs text-left">
              {STAGES.map((label, i) => {
                const done = completed > i
                const active = !done && i === stage
                return (
                  <li key={label} className="relative flex items-center gap-4 pb-7 last:pb-0">
                    {i < STAGES.length - 1 && (
                      <span
                        aria-hidden
                        className="rail-line absolute top-6 bottom-1 left-[0.4375rem] w-px text-haze-500/70"
                      />
                    )}
                    <span
                      className={cx(
                        'relative z-10 grid size-3.5 shrink-0 place-items-center rounded-full border transition-colors duration-300',
                        done
                          ? 'border-gold-400 bg-gold-400'
                          : active
                            ? 'animate-pulse border-gold-400/70 bg-transparent'
                            : 'border-haze-500/70 bg-ink-950',
                      )}
                    >
                      {done && <Check className="size-2 text-ink-950" strokeWidth={4} />}
                    </span>
                    <span
                      className={cx(
                        'text-[0.9375rem] transition-colors duration-300',
                        done ? 'text-paper-50' : active ? 'text-paper-100' : 'text-haze-500',
                      )}
                    >
                      {label}
                    </span>
                  </li>
                )
              })}
            </ol>

            <AnimatePresence mode="wait">
              {waitTier > 0 && !ready && (
                <motion.p
                  key={waitTier}
                  className="eyebrow mt-8 text-haze-500"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.3 }}
                >
                  {LONG_WAIT_MESSAGES[waitTier - 1].text}
                </motion.p>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

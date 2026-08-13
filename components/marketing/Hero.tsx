'use client'

import { useEffect, useRef } from 'react'
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion'
import { ButtonLink, Arrow } from '@/components/ui/Button'
import { plate } from '@/lib/format'

const EASE = [0.16, 1, 0.3, 1] as const

/**
 * The plate drifts an almost imperceptible amount toward wherever the
 * pointer is — a few pixels of parallax between the photograph and the
 * grain/gradient layers above it, so the hero reads as a space with depth
 * rather than a flat backdrop. Springs (not raw pointer values) so it settles
 * rather than tracks 1:1 — that's what keeps it subliminal instead of
 * "the background is animated." Skipped entirely under reduced motion; the
 * check happens inside the effect (client-only, post-mount) rather than
 * during render, so it never disagrees with the server-rendered markup.
 */
function useHeroParallax(ref: React.RefObject<HTMLElement | null>) {
  const prefersReduced = useReducedMotion()
  const rawX = useMotionValue(0)
  const rawY = useMotionValue(0)
  const x = useSpring(rawX, { stiffness: 40, damping: 20, mass: 0.6 })
  const y = useSpring(rawY, { stiffness: 40, damping: 20, mass: 0.6 })

  useEffect(() => {
    if (prefersReduced) return
    const node = ref.current
    if (!node) return

    const onMove = (e: PointerEvent) => {
      const rect = node.getBoundingClientRect()
      const px = (e.clientX - rect.left) / rect.width - 0.5
      const py = (e.clientY - rect.top) / rect.height - 0.5
      rawX.set(px)
      rawY.set(py)
    }
    const onLeave = () => {
      rawX.set(0)
      rawY.set(0)
    }

    node.addEventListener('pointermove', onMove)
    node.addEventListener('pointerleave', onLeave)
    return () => {
      node.removeEventListener('pointermove', onMove)
      node.removeEventListener('pointerleave', onLeave)
    }
  }, [prefersReduced, ref, rawX, rawY])

  return { x, y }
}

/** Lines mask upward from behind a clipped row — the editorial reveal. */
function Line({
  children,
  delay,
  className,
}: {
  children: React.ReactNode
  delay: number
  className?: string
}) {
  return (
    /* The mask needs room for the italic descender or Bodoni's `y` gets cut. */
    <span className="block overflow-hidden pb-[0.22em] mb-[-0.16em]">
      <motion.span
        className={className}
        initial={{ y: '105%' }}
        animate={{ y: '0%' }}
        transition={{ duration: 1.1, delay, ease: EASE }}
        style={{ display: 'block' }}
      >
        {children}
      </motion.span>
    </span>
  )
}

export function Hero() {
  const sectionRef = useRef<HTMLElement>(null)
  const { x, y } = useHeroParallax(sectionRef)
  const plateX = useTransform(x, (v) => v * -10)
  const plateY = useTransform(y, (v) => v * -10)
  const glowX = useTransform(x, (v) => v * -22)
  const glowY = useTransform(y, (v) => v * -22)

  return (
    <section
      ref={sectionRef}
      className="relative isolate flex min-h-[100svh] flex-col justify-end overflow-hidden bg-ink-950 pt-24 pb-14 md:pb-20"
    >
      {/* Photographic plate. Swap this src for a real photograph. A very slow
          Ken Burns drift plus a few pixels of pointer parallax (see
          useHeroParallax) — both are meant to register subconsciously, not
          as "the background is animated." */}
      <motion.div
        className="plate absolute -inset-4 -z-10"
        style={{ x: plateX, y: plateY }}
        animate={{ scale: [1, 1.035, 1] }}
        transition={{ duration: 42, repeat: Infinity, ease: 'easeInOut' }}
      >
        <img
          src={plate(2400, 1400, '#0e2c35')}
          alt=""
          aria-hidden
          className="size-full object-cover"
        />
      </motion.div>
      <div className="horizon grain absolute inset-0 -z-10" />
      {/* A faint warm glow that drifts opposite the plate, at a slightly
          larger radius — the same parallax depth cue, one layer further
          back. */}
      <motion.div
        aria-hidden
        className="pointer-events-none absolute -inset-20 -z-10 opacity-40"
        style={{
          x: glowX,
          y: glowY,
          background:
            'radial-gradient(closest-side, rgba(240,180,82,0.16), transparent 70%)',
        }}
        animate={{ opacity: [0.28, 0.42, 0.28] }}
        transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
      />
      <div
        aria-hidden
        className="absolute inset-x-0 top-0 -z-10 h-64 bg-gradient-to-b from-ink-950 via-ink-950/60 to-transparent"
      />

      {/* Signature: the rail. A hairline with the three planning stations and a
          traveller node that runs the line. Becomes the scroll cue on mobile. */}
      <div
        aria-hidden
        className="pointer-events-none absolute top-[22vh] bottom-[22vh] left-6 hidden w-px lg:block xl:left-10"
      >
        <div className="rail-line absolute inset-0 text-haze-400/70" />
        <motion.span
          className="absolute -left-0.75 size-1.75 rounded-full bg-gold-400 shadow-[0_0_14px_2px_rgba(240,180,82,0.55)]"
          initial={{ top: '0%' }}
          animate={{ top: ['0%', '100%'] }}
          transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut', repeatDelay: 1.2 }}
        />
        {['Preferences', 'Itinerary', 'Yours'].map((label, i) => (
          <div
            key={label}
            className="absolute -left-1 flex items-start gap-3"
            style={{ top: `${i * 50}%` }}
          >
            <span className="-mt-1 size-2 shrink-0 rounded-full border border-haze-400/70 bg-ink-950" />
            <span className="eyebrow whitespace-nowrap text-haze-500 [writing-mode:vertical-rl] rotate-180">
              {label}
            </span>
          </div>
        ))}
      </div>

      {/* Right-edge film caption */}
      <span
        aria-hidden
        className="eyebrow absolute top-1/2 right-4 hidden origin-right -rotate-90 whitespace-nowrap text-haze-500/70 xl:block"
      >
        Tokyo · 35.6762° N, 139.6503° E
      </span>

      <div className="shell relative">
        <div className="lg:pl-16 xl:pl-20">
          <motion.p
            className="eyebrow text-gold-400"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8, delay: 0.15 }}
          >
            Personalized itineraries
          </motion.p>

          <h1 className="display mt-6 text-[clamp(3.25rem,11.5vw,9.5rem)] text-paper-50">
            <Line delay={0.25}>Your trip.</Line>
            <Line delay={0.38} className="pl-[0.28em] text-gold-300 italic">
              Your way.
            </Line>
          </h1>

          <motion.p
            className="measure mt-8 text-[1.0625rem] leading-[1.7] text-haze-300 md:text-[1.125rem]"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, delay: 0.6, ease: EASE }}
          >
            Tell us where you&rsquo;re going, how you like to travel, and what you
            love to do. Voyage creates a personalized itinerary around you.
          </motion.p>

          <motion.div
            className="mt-10 flex flex-col gap-3 sm:flex-row sm:items-center"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, delay: 0.72, ease: EASE }}
          >
            <ButtonLink href="/plan" size="lg">
              Plan my trip <Arrow />
            </ButtonLink>
            <ButtonLink href="/#destinations" variant="ghost" size="lg">
              Explore destinations
            </ButtonLink>
          </motion.div>
        </div>

        {/* Scroll cue */}
        <motion.div
          className="mt-16 flex items-center gap-4 lg:mt-20 lg:pl-16 xl:pl-20"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8, delay: 1.1 }}
        >
          <span className="relative h-px w-24 overflow-hidden bg-white/15">
            <motion.span
              className="absolute inset-y-0 left-0 w-10 bg-gold-400"
              animate={{ x: ['-100%', '340%'] }}
              transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
            />
          </span>
          <span className="eyebrow text-haze-500">Scroll</span>
        </motion.div>
      </div>
    </section>
  )
}

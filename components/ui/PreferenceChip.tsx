'use client'

import { motion } from 'framer-motion'
import { Check } from 'lucide-react'
import { cx } from '@/lib/format'

type Props = {
  label: string
  glyph?: string
  selected?: boolean
  onClick?: () => void
  /** `light` sits on paper, `dark` on petrol. */
  tone?: 'light' | 'dark'
  size?: 'sm' | 'md'
  /** Static chips (no toggle) render as a span. */
  readOnly?: boolean
  className?: string
}

/**
 * The one deliberately round element in a design of square corners: a chip is
 * a tag, and tags are round.
 */
export function PreferenceChip({
  label,
  glyph,
  selected = false,
  onClick,
  tone = 'dark',
  size = 'md',
  readOnly = false,
  className,
}: Props) {
  const sizing =
    size === 'sm'
      ? 'h-8 gap-1.5 px-3 text-[0.8125rem]'
      : 'h-11 gap-2.5 px-5 text-[0.9375rem]'

  const idle =
    tone === 'dark'
      ? 'border-white/12 bg-white/5 text-paper-100 hover:border-white/28 hover:bg-white/8'
      : 'border-ink-900/12 bg-white/70 text-ink-800 hover:border-ink-900/28 hover:bg-white'

  const active =
    tone === 'dark'
      ? 'border-gold-400/70 bg-gold-400/14 text-gold-200'
      : 'border-gold-600/60 bg-gold-400/18 text-gold-700'

  const content = (
    <>
      {glyph && (
        <span aria-hidden className="text-[1.05em] leading-none">
          {glyph}
        </span>
      )}
      <span className="leading-none font-medium">{label}</span>
      {selected && !readOnly && (
        <motion.span
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.28, ease: [0.34, 1.36, 0.64, 1] }}
          className="grid size-4 place-items-center rounded-full bg-gold-400 text-ink-950"
        >
          <Check className="size-2.5" strokeWidth={3} />
        </motion.span>
      )}
    </>
  )

  const classes = cx(
    'inline-flex items-center rounded-full border transition-[background-color,border-color,color] duration-200',
    sizing,
    selected ? active : idle,
    className,
  )

  if (readOnly) {
    return <span className={classes}>{content}</span>
  }

  return (
    <motion.button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      whileTap={{ scale: 0.96 }}
      transition={{ duration: 0.15 }}
      className={classes}
    >
      {content}
    </motion.button>
  )
}

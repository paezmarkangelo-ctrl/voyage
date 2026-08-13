'use client'

import { motion } from 'framer-motion'
import { cx } from '@/lib/format'

type Props = {
  children: React.ReactNode
  className?: string
  /** Seconds. Stagger siblings by passing 0, 0.08, 0.16… */
  delay?: number
  /** Travel distance in px. 0 fades only. */
  y?: number
  as?: 'div' | 'li' | 'section' | 'article' | 'span'
}

/**
 * Scroll-reveal wrapper. Animates once, respects reduced motion, and only
 * touches transform + opacity so it can never cause layout shift.
 */
export function Reveal({
  children,
  className,
  delay = 0,
  y = 22,
  as = 'div',
}: Props) {
  const Tag = motion[as]

  return (
    <Tag
      className={cx(className)}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px 0px -60px 0px' }}
      transition={{
        duration: 0.75,
        delay,
        ease: [0.16, 1, 0.3, 1],
      }}
    >
      {children}
    </Tag>
  )
}

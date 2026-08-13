'use client'

import { AnimatePresence, motion } from 'framer-motion'
import { AlertCircle, Info } from 'lucide-react'
import { cx } from '@/lib/format'

type Props = {
  /** Nothing renders when this is null — safe to pass a validator's result. */
  message: string | null | undefined
  tone?: 'light' | 'dark'
  variant?: 'attention' | 'info'
  className?: string
  /** Optional action, e.g. a link back to the step that needs attention. */
  action?: React.ReactNode
}

/**
 * Inline validation and status message.
 *
 * Uses the brand's gold rather than a warning red — the palette has no red in
 * it, and nothing here is an emergency. The tone is "this still needs you",
 * not "something broke".
 */
export function Notice({
  message,
  tone = 'light',
  variant = 'attention',
  className,
  action,
}: Props) {
  const Icon = variant === 'attention' ? AlertCircle : Info

  return (
    <AnimatePresence initial={false}>
      {message && (
        <motion.div
          role="status"
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className={cx(
            'flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[3px] border px-4 py-3 text-[0.875rem]',
            tone === 'light'
              ? 'border-gold-600/35 bg-gold-400/14 text-ink-800'
              : 'border-gold-400/30 bg-gold-400/12 text-paper-100',
            className,
          )}
        >
          <Icon
            className={cx('size-4 shrink-0', tone === 'light' ? 'text-gold-700' : 'text-gold-300')}
            strokeWidth={1.75}
          />
          <span className="min-w-0 flex-1">{message}</span>
          {action}
        </motion.div>
      )}
    </AnimatePresence>
  )
}

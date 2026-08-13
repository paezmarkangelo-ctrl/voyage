'use client'

import { motion } from 'framer-motion'

/**
 * Per-navigation entrance. A template remounts on every route change, which is
 * what makes this a page transition rather than a one-time mount animation.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </motion.div>
  )
}

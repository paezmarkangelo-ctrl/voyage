'use client'

import { MotionConfig } from 'framer-motion'

/**
 * `reducedMotion="user"` makes every motion component honour the OS setting
 * without any component branching on it — branching on `useReducedMotion()`
 * during render produces a server/client hydration mismatch.
 */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>
}

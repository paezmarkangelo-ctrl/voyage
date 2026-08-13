'use client'

import { useEffect, useState } from 'react'

/**
 * Returns false on the server and on first paint, then the real match. Only
 * use it for behaviour that starts after a user interaction — branching layout
 * on it during initial render would produce a hydration mismatch.
 */
export function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(false)

  useEffect(() => {
    const mql = window.matchMedia(query)
    setMatches(mql.matches)
    const onChange = (e: MediaQueryListEvent) => setMatches(e.matches)
    mql.addEventListener('change', onChange)
    return () => mql.removeEventListener('change', onChange)
  }, [query])

  return matches
}

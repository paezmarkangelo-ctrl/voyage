/**
 * FNV-1a, used only as a deterministic tie-breaker.
 *
 * The generator never calls `Math.random()`. When two activities score equally
 * well, "Regenerate" needs to be able to prefer a different one without
 * becoming unpredictable — so the variant number is folded into a stable hash
 * of the activity id and that decides the order.
 */
export function hash(input: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h
}

/**
 * A stable 0–1 value for an id under a given variant.
 *
 * The variant goes **first**. Appending it instead leaves it one multiply from
 * the end of the digest, so variants 0 and 1 shift every id by the same
 * constant (±the FNV prime) and the relative order of a tie group survives
 * intact — "Regenerate" then returns the trip it just produced. Hashing the
 * variant first pushes the difference through the full avalanche.
 */
export function jitter(id: string, variant: number): number {
  return hash(`${variant}::${id}`) / 0xffffffff
}

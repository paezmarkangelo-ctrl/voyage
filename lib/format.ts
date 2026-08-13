/** Presentation helpers. Pure functions — safe on server and client. */

import type { VerifiableField, Verification, VerificationStatus } from '@/lib/types'

/** "14:30" → "2:30 PM" */
export function formatTime(time24: string) {
  const [h, m] = time24.split(':').map(Number)
  const suffix = h >= 12 ? 'PM' : 'AM'
  const hour = h % 12 === 0 ? 12 : h % 12
  return `${hour}:${String(m).padStart(2, '0')} ${suffix}`
}

/** 90 → "1h 30m" */
export function formatDuration(minutes: number) {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `${m}m`
  if (m === 0) return `${h}h`
  return `${h}h ${m}m`
}

/** 45000 → "₱45,000" */
export function formatPeso(amount: number) {
  return `₱${amount.toLocaleString('en-PH')}`
}

/** 2 → "02" */
export function pad(n: number) {
  return String(n).padStart(2, '0')
}

export function cx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(' ')
}

/**
 * Brand-tinted placeholder plate.
 *
 * Deliberately a placeholder rather than a photo URL: `docs/DATA-INTEGRITY.md`
 * forbids inventing image URLs, and an honest placeholder beats a plausible
 * fake. Swap for a licensed or official photo and the CSS treatment keeps
 * working as a colour grade.
 */
export function plate(width: number, height: number, tint: string) {
  const hex = tint.replace('#', '')
  return `https://placehold.co/${width}x${height}/${hex}/${hex}/png`
}

// ------------------------------------------------------- verification voice

/**
 * How confident we are about one field, never better than the record itself.
 * A `verified` price on an `unknown` listing is not a verified price.
 */
export function confidenceOf(
  verification: Verification | undefined,
  field: VerifiableField,
): VerificationStatus {
  if (!verification) return 'unknown'
  const record = verification.status
  const own = verification.fields?.[field] ?? record
  if (record === 'verified') return own
  if (record === 'estimated') return own === 'verified' ? 'estimated' : own
  // An unsourced record can still carry Voyage's own estimates — those are ours
  // to vouch for — but it can never promote a field to verified.
  return own === 'verified' ? 'unknown' : own
}

/** A rating is only ever shown when a named source stands behind it. */
export function ratingIsShowable(verification: Verification | undefined) {
  return (
    confidenceOf(verification, 'rating') === 'verified' && Boolean(verification?.sourceName)
  )
}

const MONEY = /\d/

/**
 * Prefixes a price with "Est." when it is Voyage's own figure and actually
 * names an amount. "Free", "Included", and "In accommodation" are left alone —
 * "Est. Included" is noise, and the detail panel labels the field anyway.
 */
export function costLabel(price: string, verification: Verification | undefined) {
  if (confidenceOf(verification, 'cost') === 'verified') return price
  return MONEY.test(price) ? `Est. ${price}` : price
}

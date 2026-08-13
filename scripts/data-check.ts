/**
 * Data integrity audit.  `npm run check:data`
 *
 * Enforces `docs/DATA-INTEGRITY.md` against the shipped catalogue, and fails
 * the build when prohibited information is present.
 *
 * This deliberately checks the *rules*, not whether fields exist. A record with
 * a fully populated `verification` block that still claims a founding date, a
 * ticket price as fact, or an invented rating fails here — which is the whole
 * point. Field presence is easy to satisfy and proves nothing.
 *
 * Every finding prints the record id and the exact offending text so it can be
 * fixed rather than merely acknowledged.
 */

import type { ActivityTemplate, Destination, Verification } from '../lib/types'
import { activityTemplates, activitiesFor } from '../lib/data/activities'
import { destinations, getDestination } from '../lib/data/destinations'
import { generateItinerary } from '../lib/itinerary'
import { sampleTripRequest } from '../lib/data/sampleTrip'
import { getTemplate } from '../lib/data/activities'

type Finding = { rule: string; id: string; detail: string }

const findings: Finding[] = []
let checks = 0

function check(rule: string, id: string, ok: boolean, detail: string) {
  checks++
  if (!ok) findings.push({ rule, id, detail })
}

// --------------------------------------------------------------- rule sets

/**
 * Phrases that assert something a reader could look up and hold us to. The
 * catalogue is hand-written, so anything checkable in it is unsourced by
 * definition — see `docs/DATA-INTEGRITY.md` §3.
 */
const CLAIM_PATTERNS: Array<{ label: string; re: RegExp }> = [
  { label: 'a year or date', re: /\b(1[0-9]{3}|20[0-9]{2})\b/ },
  { label: 'a founding claim', re: /\b(founded|established|built|opened|dates? back|since)\s+(in\s+)?\d/i },
  { label: 'a superlative', re: /\b(oldest|newest|largest|biggest|smallest|tallest|busiest|best-preserved|world-famous|most famous|only .{0,20}in the (world|country|city))\b/i },
  { label: 'a clock time', re: /\b([01]?\d|2[0-3]):[0-5]\d\b/ },
  { label: 'stated opening hours', re: /\b(open|opens|closes|closed)\b[^.]{0,24}\b(am|pm|daily|until)\b/i },
  { label: 'a spelled-out count', re: /\b(two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|billion)[- ](hundred|thousand|million|metres|meters|kilometres|kilometers|floors?|storeys?|stories|seats?|courses?|steps?|hectares?|miles?|bars?|shops?|counters?|macaques?|people|men|trees?)\b/i },
  { label: 'a numeric measurement', re: /\b\d+(\.\d+)?\s?(km|m|metres|meters|kilometres|kilometers|miles|hectares|floors?|storeys?|seats?|courses?|steps?)\b/i },
  { label: 'an ordinal floor', re: /\b\d+(st|nd|rd|th)\s+floor\b/i },
  { label: 'a review count', re: /\b[\d,]+\s+(reviews?|ratings?)\b/i },
  { label: 'a star rating', re: /★|⭐|\b\d\.\d\s*(stars?|\/\s*5)\b/i },
  { label: 'a Michelin or awards claim', re: /\b(michelin|\d[- ]star|award-winning|unesco)\b/i },
  { label: 'a bare currency amount in prose', re: /(¥|₩|€|\$|£|Rp\s?)\s?[\d,]{3,}/ },
]

/**
 * Named hospitality businesses previously in the catalogue, written from model
 * knowledge. `docs/DATA-INTEGRITY.md` §6 forbids naming a restaurant or bar we
 * cannot source, so these must not come back without one.
 */
const RETIRED_VENUE_NAMES = [
  'Nagi',
  'Namiki Yabu',
  'Russ & Daughters',
  'Russ and Daughters',
  'Katz',
  'Single Fin',
  'Locavore',
  "Mag's Park",
]

/** Hosts we are allowed to emit an image from. */
const ALLOWED_IMAGE_HOSTS = ['placehold.co']

/**
 * Real (non-placeholder) photo hosts, allowed only alongside `imageCredit` —
 * see the destination image audit below and `docs/DATA-INTEGRITY.md`.
 */
const ALLOWED_PHOTO_HOSTS = ['upload.wikimedia.org']

// ------------------------------------------------------------- field rules

function auditVerification(id: string, v: Verification | undefined, label: string) {
  check('verification present', id, Boolean(v), `${label} has no verification block`)
  if (!v) return

  check(
    'verification status valid',
    id,
    ['verified', 'estimated', 'unknown'].includes(v.status),
    `status "${v.status}" is not one of verified | estimated | unknown`,
  )

  // §7 — never claim verification because the place happens to be real.
  check(
    'verified implies a source',
    id,
    v.status !== 'verified' || Boolean(v.sourceName),
    'status is "verified" but no sourceName is given',
  )

  // §8 — a URL is only ever the page actually used.
  check(
    'source url implies a source name',
    id,
    !v.sourceUrl || Boolean(v.sourceName),
    'sourceUrl present without a sourceName — a bare URL cannot be checked',
  )
  check(
    'source url implies verification',
    id,
    !v.sourceUrl || v.status === 'verified',
    'sourceUrl present on a record that is not verified',
  )
  check(
    'source url is https',
    id,
    !v.sourceUrl || v.sourceUrl.startsWith('https://'),
    `sourceUrl "${v.sourceUrl}" is not https`,
  )
  check(
    'verified records are dated',
    id,
    v.status !== 'verified' || Boolean(v.verifiedAt),
    'verified without a verifiedAt — verification decays and has to be re-checked',
  )

  // A field may never be more confident than the record carrying it.
  for (const [field, status] of Object.entries(v.fields ?? {})) {
    check(
      'no field outranks its record',
      id,
      !(status === 'verified' && v.status !== 'verified'),
      `field "${field}" claims verified on a record that is ${v.status}`,
    )
  }

  // The money and travel figures must declare themselves, always.
  check(
    'cost confidence declared',
    id,
    Boolean(v.fields?.cost),
    'verification.fields.cost is unset — a price must say whether it is ours',
  )
  check(
    'travel confidence declared',
    id,
    Boolean(v.fields?.travelMinutes),
    'verification.fields.travelMinutes is unset — travel times are never exact',
  )
}

function auditProse(id: string, text: string, where: string) {
  for (const { label, re } of CLAIM_PATTERNS) {
    const hit = text.match(re)
    check(
      `no unsupported claims (${label})`,
      id,
      !hit,
      `${where} contains ${label}: "${hit?.[0]}" — in: ${truncate(text)}`,
    )
  }
}

function truncate(s: string) {
  return s.length > 96 ? `${s.slice(0, 93)}…` : s
}

// ------------------------------------------------------------- activities

for (const t of activityTemplates as ActivityTemplate[]) {
  auditVerification(t.id, t.verification, 'activity')

  // §6 — no invented social proof, under any circumstances.
  const ratingSourced =
    t.verification?.status === 'verified' &&
    t.verification.fields?.rating === 'verified' &&
    Boolean(t.verification.sourceName)
  check(
    'no unsourced rating',
    t.id,
    t.rating === undefined || ratingSourced,
    `carries rating ${t.rating} with no verified source`,
  )

  auditProse(t.id, t.description, 'description')
  auditProse(t.id, t.name, 'name')

  // §6 — named restaurants and bars we cannot source.
  for (const venue of RETIRED_VENUE_NAMES) {
    const inText = `${t.name} ${t.description}`.toLowerCase().includes(venue.toLowerCase())
    check(
      'no unverified named venue',
      t.id,
      !inText || t.verification?.status === 'verified',
      `names "${venue}" without a verified source`,
    )
  }

  // §6 — no fabricated image URLs.
  let host = ''
  try {
    host = new URL(t.image).host
  } catch {
    host = ''
  }
  check(
    'image host is allowed',
    t.id,
    ALLOWED_IMAGE_HOSTS.includes(host) || t.verification?.status === 'verified',
    `image points at "${host || t.image}", which is neither the branded placeholder nor a verified source`,
  )

  // Prices must not dress themselves up as confirmed.
  check(
    'price label makes no verification claim',
    t.id,
    !/\b(official|confirmed|exact|current price|guaranteed)\b/i.test(t.priceLabel),
    `priceLabel "${t.priceLabel}" implies a confirmed price`,
  )
}

// ------------------------------------------------------------ destinations

for (const d of destinations as Destination[]) {
  auditVerification(d.id, d.verification, 'destination')
  auditProse(d.id, d.blurb, 'blurb')
  auditProse(d.id, d.gateway.transferLabel, 'transferLabel')

  // §6 — no fabricated image URLs, on destinations same as activities. A
  // photo is never "estimated" the way a price can be — it is either the
  // branded placeholder or a real, attributed source.
  let imageHost = ''
  try {
    imageHost = new URL(d.image).host
  } catch {
    imageHost = ''
  }
  const isPlaceholder = imageHost === 'placehold.co'
  check(
    'destination image host is allowed',
    d.id,
    isPlaceholder || ALLOWED_PHOTO_HOSTS.includes(imageHost),
    `image points at "${imageHost || d.image}", which is neither the branded placeholder nor an allowed photo host`,
  )
  check(
    'a real destination photo carries attribution',
    d.id,
    isPlaceholder || Boolean(d.imageCredit?.sourceName && d.imageCredit?.sourceUrl),
    'image is not the branded placeholder but has no imageCredit',
  )
  check(
    'imageCredit sourceUrl is https',
    d.id,
    !d.imageCredit || d.imageCredit.sourceUrl.startsWith('https://'),
    `imageCredit.sourceUrl "${d.imageCredit?.sourceUrl}" is not https`,
  )
}

// ============================================================= PHASE 5
// Catalogue-scale invariants — the destination/activity data now spans many
// countries and many hand-written files (`lib/data/destinations/*.ts`,
// `lib/data/activities/*.ts`), so uniqueness and cross-referencing are no
// longer obviously true just by reading one small file; they are checked
// here so a copy-paste error in a new country/city file fails the build
// instead of shipping a silently broken destination.
// =========================================================================

// ----------------------------------------------------------- uniqueness

{
  const destIds = destinations.map((d) => d.id)
  const dupDestIds = destIds.filter((id, i) => destIds.indexOf(id) !== i)
  check(
    'no duplicate destination ids',
    'destinations',
    dupDestIds.length === 0,
    `duplicate destination id(s): ${[...new Set(dupDestIds)].join(', ')}`,
  )

  const activityIds = activityTemplates.map((t) => t.id)
  const dupActivityIds = activityIds.filter((id, i) => activityIds.indexOf(id) !== i)
  check(
    'no duplicate activity ids',
    'activities',
    dupActivityIds.length === 0,
    `duplicate activity id(s): ${[...new Set(dupActivityIds)].join(', ')}`,
  )
}

// --------------------------------------------------- country grouping

for (const d of destinations as Destination[]) {
  check('destination has a countryId', d.id, Boolean(d.countryId), 'countryId is empty')
  check(
    'countryId is a stable kebab-case slug, not a display name',
    d.id,
    /^[a-z0-9]+(-[a-z0-9]+)*$/.test(d.countryId),
    `countryId "${d.countryId}" is not kebab-case`,
  )
  check('destination has a region', d.id, Boolean(d.region), 'region is empty')

  // Every destination sharing a countryId must agree on the country's
  // display name and region — otherwise the destination selector would
  // silently split one country into two groups, or show a mismatched label.
  const sibling = destinations.find((other) => other.countryId === d.countryId)
  check(
    'countryId maps to one consistent country name',
    d.id,
    !sibling || sibling.country === d.country,
    `countryId "${d.countryId}" is used for both "${sibling?.country}" and "${d.country}"`,
  )
  check(
    'countryId maps to one consistent region',
    d.id,
    !sibling || sibling.region === d.region,
    `countryId "${d.countryId}" is used for both region "${sibling?.region}" and "${d.region}"`,
  )
}

// ------------------------------------------------------ cross-references

for (const t of activityTemplates as ActivityTemplate[]) {
  check(
    'every activity references a real destination',
    t.id,
    Boolean(getDestination(t.destinationId)),
    `destinationId "${t.destinationId}" does not resolve to any destination`,
  )
  check(
    'activity id is namespaced to its own destination',
    t.id,
    t.id.startsWith(`${t.destinationId}-`),
    `id does not start with "${t.destinationId}-"`,
  )
}

// -------------------------------------------------- resolution / plannability

for (const d of destinations as Destination[]) {
  check('destination resolves by id via getDestination()', d.id, Boolean(getDestination(d.id)), 'getDestination() returned null for its own id')
}

// A destination the catalogue does not have activities for must stay
// unreachable through the normal planning path — this is what backs the
// "unsupported destination" refusal (§9 of DATA-INTEGRITY.md), so a
// silently empty destination is exactly as serious a bug as a duplicate id.
const CATALOGUED_DESTINATIONS = [
  'tokyo', 'osaka', 'kyoto', 'seoul', 'busan', 'jeju', 'hong-kong', 'hanoi',
  'ho-chi-minh-city', 'da-nang', 'singapore', 'macau', 'bangkok', 'phuket',
  'chiang-mai', 'taipei', 'kuala-lumpur', 'bali', 'paris', 'barcelona',
  'new-york',
]
const KNOWN_UNSUPPORTED_DESTINATIONS = ['amalfi', 'lisbon']

for (const id of CATALOGUED_DESTINATIONS) {
  check('a destination expected to be plannable has real activities', id, activitiesFor(id).length > 0, 'activitiesFor() returned an empty catalogue')
}
for (const id of KNOWN_UNSUPPORTED_DESTINATIONS) {
  check(
    'a known-unsupported destination still resolves, but honestly has no catalogue',
    id,
    Boolean(getDestination(id)) && activitiesFor(id).length === 0,
    'expected a real Destination record with zero activities (the "not yet catalogued" pattern)',
  )
}
check(
  'every destination in the registry is accounted for as catalogued or known-unsupported',
  'destinations',
  destinations.length === CATALOGUED_DESTINATIONS.length + KNOWN_UNSUPPORTED_DESTINATIONS.length,
  `${destinations.length} destinations exist but only ${CATALOGUED_DESTINATIONS.length + KNOWN_UNSUPPORTED_DESTINATIONS.length} are accounted for above — a new destination file was added without updating this list`,
)

// -------------------------------------------------- generated output rules

/**
 * §8 — every activity in a generated itinerary must resolve to a catalogue
 * record. Fixtures are Voyage's own scaffolding and carry no templateId, so
 * they are checked for their verification block instead.
 */
const itinerary = generateItinerary(sampleTripRequest)

for (const day of itinerary.days) {
  for (const a of day.activities) {
    const id = `${itinerary.destination.id}/day${day.day}/${a.id}`

    if (a.fixed) {
      check(
        'fixture declares its confidence',
        id,
        a.verification?.status === 'estimated',
        'a generated fixture must present itself as estimated',
      )
      continue
    }

    check(
      'scheduled activity resolves to the catalogue',
      id,
      Boolean(a.templateId) && Boolean(getTemplate(a.templateId)),
      `templateId "${a.templateId}" does not resolve to a catalogue record`,
    )
    check(
      'scheduled activity carries verification through',
      id,
      Boolean(a.verification),
      'verification was lost between template and schedule',
    )
    check(
      'no rating survives into the itinerary',
      id,
      a.rating === undefined ||
        (a.verification?.fields?.rating === 'verified' && Boolean(a.verification.sourceName)),
      `rendered with rating ${a.rating} and no source`,
    )
  }
}

// The trip total is a Voyage estimate and the UI must never imply otherwise.
check(
  'trip cost is an estimate',
  itinerary.id,
  itinerary.estimatedCost.total > 0,
  'the budget roll-up produced nothing — the estimate has to survive the cleanup',
)

// ------------------------------------------------------------------ report

const byRule = new Map<string, Finding[]>()
for (const f of findings) {
  byRule.set(f.rule, [...(byRule.get(f.rule) ?? []), f])
}

if (findings.length === 0) {
  console.log(`\n✓ data integrity: ${checks} checks passed across ${activityTemplates.length} activities, ${destinations.length} destinations, and one generated itinerary.\n`)
  process.exit(0)
}

console.error(`\n✗ data integrity: ${findings.length} of ${checks} checks failed.\n`)
for (const [rule, list] of byRule) {
  console.error(`  ${rule} — ${list.length}`)
  for (const f of list.slice(0, 8)) console.error(`    ${f.id}: ${f.detail}`)
  if (list.length > 8) console.error(`    …and ${list.length - 8} more`)
  console.error('')
}
process.exit(1)

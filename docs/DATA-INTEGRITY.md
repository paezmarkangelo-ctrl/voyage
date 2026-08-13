# Voyage — Verified Travel Data Requirement

> **If Voyage doesn't know, Voyage says it doesn't know.**
> Accuracy is more important than making an itinerary look complete.

This is a product requirement, not a style guide. It binds every phase from
Phase 3 onward, and it outranks any instruction to make the itinerary richer,
longer, or more convincing.

**Voyage must never present fabricated travel information as factual.**

---

## 1. The three states of information

Every fact Voyage puts on screen is in exactly one of three states. There is no
fourth state, and "probably right" is not one of them.

### Verified

Came from a trusted source or a curated dataset whose provenance we can name.

> **Sensō-ji Temple** — Tokyo, Japan
> ✓ Verified · Japan National Tourism Organization

Displayed normally. May carry a subtle source indicator.

### Estimated

Calculated by Voyage rather than read from a source. Legitimate, useful, and
must be labelled as ours.

Examples: daily food budget, local transport allowance, travel duration between
two stops, total trip cost.

> Estimated travel time: ~35 min
> Estimated trip cost: ₱62,400

Never styled to look like a confirmed price, schedule, or measurement.

### Unknown

Voyage cannot verify it. **Do not invent a value.** Either omit the field or
say so:

> Information unavailable
> Admission: see official site

---

## 2. Never invent

Not from model knowledge, not from a plausible pattern, not "as a placeholder
we'll fix later":

attractions · restaurants · hotels · neighbourhoods · landmarks · activities ·
addresses · opening hours · ticket prices · travel times · transportation
routes · ratings · reviews · booking availability · photos · URLs

---

## 3. Model knowledge is not verification

If the model "knows" an attraction usually costs ¥500, that price is **not
verified**. Knowing a fact and being able to cite a source for it are different
things, and only the second one counts here.

Every factual value must either:

1. arrive from a verified application data source, or
2. be marked `estimated`, or
3. be marked `unknown` / omitted.

There is no path where the model's recall becomes a verified fact.

---

## 4. Trusted sources

In priority order:

1. **Official tourism organisations** — Japan National Tourism Organization,
   Tourism Authority of Thailand, Visit California, Visit Paris, Visit Seoul,
   Tourism Australia, official city and national tourism boards.
2. **Official attraction websites** — for hours, admission, location, official
   descriptions, visitor information.
3. **Official transport providers** — for train routes, airport transfers,
   ferries, schedules.
4. **Other reputable sources**, only when no official source exists.

### Source URLs

A `sourceUrl` must point at the page actually used to verify the information.

Do not construct URLs. Do not guess them. Do not use one because the shape
looks right. If the source cannot be confidently established, leave it
`undefined` and downgrade the affected fields to `estimated` or `unknown`.

---

## 5. Static verified data vs live data

These are different things and must not be conflated.

| | Example | Where it can live |
| --- | --- | --- |
| **Static verified** | Sensō-ji exists, and it is in Asakusa, Tokyo | Curated dataset |
| **Live** | Sensō-ji is open today 06:00–17:00 | Requires a current source |

A curated dataset can say a place exists. It cannot say what a place is doing
today. Never render static data in a way that implies currency.

---

## 6. Field-by-field rules

### Prices

Never imply a price is current unless it came from a current verified source.

- ✅ `Admission: approximately ¥500` (estimate)
- ✅ `Admission: see official site` (unknown)
- ❌ `Admission: ¥500` presented as fact

The trip total is always **Estimated trip cost**.

### Opening hours

If we do not have verified hours, we do not show hours. The scheduler may still
place an activity in a generally suitable part of the day — that is a planning
preference, not a claim about opening times. Never print `Open 9:00–17:00`
without a source.

### Travel times

Label as estimated unless they come from a real routing provider.

- ✅ `Estimated travel time: ~35 min`
- ❌ `35 minutes`

### Restaurants

Do not invent restaurants. Until verified restaurant data is wired in,
recommend a *kind* of meal in a *real* area:

- ✅ "Try a local ramen shop in Shinjuku."
- ❌ "Visit Tokyo Ramen House, 123 Example Street."

### Hotels

Never invent hotel names, prices, ratings, availability, or addresses. For
Phase 3, accommodation stays what it already is: a **preference** and an
**estimated budget line**. Voyage does not have hotel inventory and must not
imply that it does.

### Ratings and reviews

Never generate social proof. No `⭐ 4.8`, no `1,284 reviews`, unless the number
came from a verified source and carries that source with it. Fabricated ratings
are the single most persuasive lie the product could tell, which is exactly why
they are banned outright.

### Photos

Never invent image URLs. Images come from application assets, licensed sources,
official destination material, or a properly integrated image API. Otherwise
use the existing branded placeholder — an honest placeholder beats a plausible
fake.

Every destination card carries a real photo, sourced live via Wikipedia's REST
summary API (`en.wikipedia.org/api/rest_v1/page/summary/<article>`) rather than
guessed — the returned `originalimage.source` URL is used exactly as the API
returns it, hosted on `upload.wikimedia.org`. Each result was inspected before
use (the API sometimes returns an infobox logo, flag, or unrelated map instead
of a photo for a given article, and those were rejected and re-sourced from a
better article). `Destination.imageCredit` carries the Wikipedia article the
photo came from, and `scripts/data-check.ts` rejects any non-placeholder image
host that isn't `upload.wikimedia.org`, or that lacks `imageCredit`.

---

## 7. Data architecture

Verification metadata travels **with the data**, so a component can never render
a fact without also being able to see how well we know it.

Extend the existing `ActivityTemplate` in [`lib/types.ts`](../lib/types.ts). Do
not introduce a parallel activity type.

```ts
export type VerificationStatus = 'verified' | 'estimated' | 'unknown'

export type VerifiableField =
  | 'cost' | 'description' | 'hours' | 'rating' | 'travelMinutes' | 'location'

export type Verification = {
  /** How well we know this record exists and is described correctly. */
  status: VerificationStatus
  /** Required whenever `status` is `verified`. */
  sourceName?: string
  /** The page actually used. Never constructed, never guessed. */
  sourceUrl?: string
  /** ISO date the check was made. */
  verifiedAt?: string
  /**
   * Per-field refinement. A place can be verified while its price is only an
   * estimate, and the UI has to be able to tell the difference.
   */
  fields?: Partial<Record<VerifiableField, VerificationStatus>>
}
```

The field is **required** on `ActivityTemplate`, `Activity`, and `Destination`.
Optional metadata is metadata nobody fills in; required metadata means a record
cannot exist in this codebase without stating what we know about it.

> **Note on the per-field extension.** The brief specifies a single status per
> activity. That is not expressive enough for the common case — a temple whose
> existence and location are verified but whose admission price is a two-year-old
> figure. The record-level `status` is retained exactly as briefed; `fields`
> refines it downward only. A field is never treated as better-verified than its
> record, which `confidenceOf()` in `lib/format.ts` enforces at render time and
> `scripts/data-check.ts` enforces in the data.

`Activity` (the scheduled form) carries the same `verification` through from its
template, so nothing is lost between planning and rendering. Generated fixtures —
the flight, the transfer, check-in — are Voyage's own scaffolding and carry
`status: 'estimated'`.

---

## 8. What the AI is allowed to return

The planner returns **references, not records**.

```json
{ "activityId": "tokyo-sensoji", "startTime": "09:30", "durationMinutes": 90 }
```

The server resolves it:

```
activityId → verified activity catalogue → real Activity object
```

The planner must never be able to emit this:

```json
{ "name": "Amazing Tokyo Temple", "address": "…", "price": 500 }
```

**Validation is mandatory, not advisory.** Any `activityId` that does not
resolve is dropped and logged. A model response that invents records fails
validation as a whole rather than being partially trusted. This is what makes
"the AI cannot silently fabricate" a structural guarantee instead of a prompt
instruction.

---

## 9. Unsupported destinations

If a traveller asks for somewhere Voyage has no verified data for, Voyage does
not improvise a trip. It says so:

> **We don't have enough verified information to safely build this trip yet.**
>
> [Choose another destination] [Try again later]

Long term, a verified external travel-data provider fills the gap. Until then,
an honest refusal is the correct output. An invented itinerary for an
unsupported city is the worst failure this product can have.

---

## 10. The pipeline

```
Verified sources
      ↓
Travel data layer          ← swappable: curated dataset today, provider later
      ↓
Verified activity catalogue
      ↓
AI planner                 ← chooses among catalogue ids; invents nothing
      ↓
Structured itinerary
      ↓
Validation                 ← every id resolves, or it doesn't ship
      ↓
Voyage UI                  ← verified / estimated / unknown, visibly distinct
```

Explicitly **not** this:

```
User → AI → whatever the AI remembers → website
```

---

## 11. Verification UI

Subtle and consistent with the existing design — gold hairline and eyebrow type,
the same register as the rest of the interface. Voyage is a travel product, not
a research database; the provenance should be findable, not loud.

- Verified: a small check plus the source name, in the activity detail panel.
- Estimated: the word **Estimated** ahead of the value.
- Unknown: the field is absent, or reads `Information unavailable`.

---

## 12. Scope for Phase 3

Do **not** attempt to build a global verified travel database by hand.

1. Keep the existing curated activities.
2. Add verification metadata to the data model where practical.
3. Make it structurally impossible for the AI to silently fabricate records.
4. Make verified vs estimated visibly distinct in the UI.
5. Design the seam so a real travel-data provider can be plugged in later.

---

## 13. Acceptance criteria

Phase 3 is not complete until all eight pass:

| # | Test | Passes when |
| --- | --- | --- |
| 1 | Plan Tokyo | Every activity corresponds to a real place |
| 2 | Plan an unsupported destination | No attractions are fabricated; the honest refusal shows |
| 3 | Inspect prices | Each is sourced, or clearly marked estimated |
| 4 | Inspect opening hours | None are invented |
| 5 | Inspect activity ids | Every generated activity resolves to a catalogue record |
| 6 | Inspect image URLs | No fabricated URLs; placeholders where unverified |
| 7 | Inspect ratings | No invented ratings or review counts |
| 8 | Read the whole itinerary | Useful, and honest about verified vs estimated |

---

## 14. Where the catalogue stands

Phase 2.5 was the cleanup pass. Every violation the original audit found is
closed, and `npm run check:data` now fails the build if any of them return.
Phase 5 (see §15) expanded the catalogue from 6 to 21 catalogued destinations
without loosening any of what follows — every rule below applied to the new
data exactly as it applied to the original six.

**Compliant**

- **No ratings anywhere.** All 163 originally-fabricated values are gone, the UI
  renders a rating only behind `ratingIsShowable()`, and `make()` in
  [`lib/data/activities/shared.ts`](../lib/data/activities/shared.ts) *throws at
  module load* if a draft carries one without a verified, named source. Adding
  an invented rating now breaks the build rather than the trust — enforced
  identically for every city file in `lib/data/activities/`.
- **Every price is labelled ours.** Cards read `Est. ¥500`; the detail panel's
  heading is `Estimated cost`; the trip total is `Estimated trip cost`.
- **Descriptions carry no checkable claims.** No founding dates, superlatives,
  counts, measurements, floor numbers, awards, or opening hours. The audit greps
  for all of these, across every city file.
- **No unverified named restaurants or bars.** Five entries were generalised to a
  dish plus a real neighbourhood. Civic institutions — museums, temples, parks,
  public markets — kept their names, per §12: removing a real landmark would be
  over-correction. Phase 5 continued this rule for every new city.
- **Travel times are framed as estimates** in the UI and declared as such in the
  data.
- **Images.** Every destination now carries a real photo sourced live via
  Wikipedia's REST summary API, with `imageCredit` naming the article it came
  from (§6, Photos). Activity images remain `placehold.co` placeholders — the
  audit rejects any other host on an unverified activity record.
- **Unsupported destinations.** Amalfi Coast and Lisbon are blocked with the §9
  refusal, worded as this document specifies — the same pattern any future
  destination without a ready catalogue would use.
- **Provenance is visible.** Every activity panel closes with a plain statement
  of what Voyage does and does not know about that listing.

**What is claimed, and what is deliberately *not* claimed**

Through Phase 2.5–4.3, nothing in the catalogue was `verified` — every record
shipped `unknown` with its money and travel figures marked `estimated`, because
no authoritative source had actually been consulted for any of it (§3: the
model's own knowledge is not verification).

**Phase 5 changed this for a small, deliberate minority of records.** For each
newly catalogued Phase 5 city, one or two unambiguous flagship landmarks were
checked against a real, fetched official source — a national/city tourism board
or the venue's own site (e.g. `gardensbythebay.com.sg` for Gardens by the Bay,
`macaotourism.gov.mo`/`icm.gov.mo` for the Ruins of St. Paul's, Korea Tourism
Organization for Haeundae Beach and Seongsan Ilchulbong, the temple's own
`shokoku-ji.jp` for Kinkaku-ji) — and only those records carry
`verification.status: 'verified'` with a real `sourceUrl` and `sourceName`.
Every other new record, and every pre-Phase-5 record, still ships `unknown`/
`estimated`, exactly as before. This is the seam §11's "Still open" item
below used to describe as untested; it is now exercised by real data, not just
by construction.

The vast majority of the catalogue — new and old — remains `unknown` by design:
a real, well-known place is not the same claim as a sourced fact about it, and
Voyage does not attempt to verify every activity by hand. The seam for closing
more of this is the same per-record `verification` override the drafts have
always supported.

**Still open**

- **`/trips`** still reads the static `savedTrips` fixture, which has not been
  through this pass.
- **Named civic institutions are mostly unsourced.** Keeping "Sensō-ji" is a
  judgement call under §12, not a verified claim, for every city where a
  fetchable official source wasn't found — the record says `unknown`, and the
  panel says so.
- **Several countries named in the Phase 5 brief are not yet catalogued**
  (Philippines, China, UAE, and further cities in France/Italy/Indonesia beyond
  what Phase 5 added) — deferred rather than rushed; see §15.

## 15. The destination model (Phase 5)

`Destination` (`lib/types.ts`) represents a **city**, not a country — it always
has, even before Phase 5. What Phase 5 added: a stable `countryId` (kebab-case,
decoupled from the `country` display name) and a `region`, purely for grouping —
grouping never affects validation, which still resolves every activity id
against the real catalogue via `getTemplate(id).destinationId`, a data lookup,
not a string convention. `lib/data/destinations/` and `lib/data/activities/` are
directories now, one file per country and per city respectively, so the pattern
in §7/§12 — a curated dataset, not a live database — scales to more destinations
by adding files, never by changing the engine, the validator, or the AI prompt.
See the README's "How the destination catalogue works" for the exact steps to
add a new one, and `scripts/data-check.ts` for the automated checks (uniqueness,
cross-referencing, `countryId` consistency, plannability) that run against every
file in both directories on every `npm run check:data`.

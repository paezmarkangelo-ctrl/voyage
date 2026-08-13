# Voyage — Phase 5

An AI travel itinerary builder. **Your trip. Your way.**

- **Phase 1** built the frontend: layout, navigation, responsive behaviour, animation, components.
- **Phase 2** made it work. The builder collects a real `TripRequest`, a deterministic
  local engine turns that into a day-by-day `Itinerary`, and `/trip` renders whatever
  the engine produced.
- **Phase 2.5** closed the data-integrity gaps in the shipped catalogue: no fabricated
  ratings, prices and travel times labelled as estimates, `verification` metadata on
  every record.
- **Phase 2.6** made the budget a real constraint: `budgetFitter.ts` trades expensive
  choices down to the traveller's number, or reports honestly when even the cheapest
  version costs more.
- **Phase 3** adds a real AI planner in front of the deterministic engine. The AI
  chooses *which* catalogue activities go on *which* day; it never invents a fact.
  See [How AI planning works](#how-ai-planning-works). There is still no live travel
  data, no booking, and no accounts — those remain future phases.
- **Phase 3.1** swapped the AI provider from Anthropic to **Google Gemini**
  (`@google/genai`) — a pure provider migration. Everything downstream of the model
  call (validation, scheduling, budget fitting, fallback) is untouched.
- **Phase 4** lets a traveller talk to an already-generated trip — "make Day 3 more
  relaxed", "add more food", "keep this under ₱45,000" — and have Voyage actually edit
  it. The AI returns a small structured *modification plan* (scope, catalogue-id
  operations, mechanical constraints), never a replacement itinerary; Voyage validates
  it, applies it through the same scheduler and budget fitter as everything else, and
  commits only if the result is provably safe. See
  [How conversational editing works](#how-conversational-editing-works).
- **Phase 4.1** makes the AI provider swappable instead of hardcoded. A `planWithProviders()`
  router tries providers in a configured order with sequential failover, before falling
  back to the deterministic engine. A DeepSeek provider was built and live-tested in
  this phase, then removed: its API has no free tier, and the available key had no
  usable balance. The abstraction stayed — a future provider is exactly one file under
  `lib/ai/providers/`, wired into `providerRouter.ts`. Nothing downstream changed: the
  same `validateAIPlan`/`validateModificationPlan`, the same scheduler, the same
  `fitToBudget()` run regardless of which provider (or none) answered. See
  [How the AI provider router works](#how-the-ai-provider-router-works).
- **Phase 4.2** filled the gap DeepSeek left: **OpenRouter**'s free-model router
  (`openrouter/free`), slotted in ahead of Gemini so Voyage keeps generating with AI
  once Gemini's own free-tier daily quota runs out — which is exactly what happened
  during Phase 4.1's own testing. The default order is now
  **OpenAI OAuth → OpenRouter → Gemini**, still sequential failover, still the same
  `AIProvider` seam — `lib/ai/providers/openrouter.ts` is the only new file.
- **Phase 4.3** stopped one unreliable provider from blocking a whole request for
  minutes. A live browser test after Phase 4.2 measured a real 2.4-minute wait — later
  testing found requests up to 17 minutes — because the official `openai` SDK's own
  retrying (up to 2 extra attempts, each with its own fresh timeout) stacked on top of
  Voyage's own repair loop (up to 2 more full attempts). `AIProvider.timeoutMs` plus a
  single `AbortController` shared across a provider's entire attempt sequence
  (initial + every repair, not reset per call) now caps that at one real, enforced
  total budget — `OPENROUTER_TIMEOUT_MS`, 60s by default. Nothing about validation,
  the repair loop itself, or the failover order changed; a cut-off provider now just
  fails faster, with the same normalized `timeout` reason it always had. See
  [How the AI provider router works](#how-the-ai-provider-router-works).
- **Phase 5** expanded the destination catalogue from 8 destinations (6 with
  activities) to 23, spanning 15 countries/territories — data expansion, not an
  engine rewrite: the scheduler, budget fitter, AI prompt/validation/resolution,
  and provider router were already fully generic per destination (everything
  destination-specific already flowed through `Destination.gateway`/`costIndex`
  and `activitiesFor(destinationId)`), so none of them changed. `Destination`
  gained two additive fields — `countryId` (a stable, kebab-case grouping key,
  decoupled from the display name) and `region` — and `lib/data/destinations.ts`
  /`lib/data/activities.ts` became directories, one file per country/city, so
  adding a destination is now a new data file plus one import line rather than
  an edit to an ever-growing shared file. See
  [How the destination catalogue works](#how-the-destination-catalogue-works).

## Running it

```bash
npm install
npm run dev                    # http://localhost:3000 — works with no AI credentials at all
npm run build                  # production build — all routes prerender static except the API routes
npm run check:data             # data integrity — fails on fabricated fields
npm run check:engine           # 64 scenario tests against the deterministic generator, no browser
npm run check:ai               # 95 tests against the AI planning path, no browser, no network
npm run check:modify           # 67 tests against the conversational-editing path, no browser, no network
npm run check:provider-router  # 70 tests against provider ordering/failover, no browser, no network
```

> This is a Next.js app, so `npm run dev` is the local server. There is no `serve.mjs`.

Copy `.env.example` to `.env.local` and configure whichever provider(s) you have —
none are required. `GEMINI_API_KEY` (free-tier keys at
[aistudio.google.com/apikey](https://aistudio.google.com/apikey)) and
`OPENROUTER_API_KEY` (free, no card required, at
[openrouter.ai/keys](https://openrouter.ai/keys)) are both the easiest to get started
with — Gemini's free tier is a small **daily** quota (not per-minute), so OpenRouter's
free router is a useful second option once that's exhausted for the day. With nothing
configured at all, every request falls back to the deterministic engine automatically —
`npm run dev` works out of the box either way.

## The flow

```
Six builder steps  →  BuilderState  →  toTripRequest()  →  TripRequest
                                                              ↓
                                                        planTrip()
                                                              ↓
                                          POST /api/generate-itinerary
                                                              ↓
                                       AI planner  →  validated?  →  yes → Itinerary
                                              ↓ no (no key / error / never validates)
                                       deterministic generateItinerary()
                                                              ↓
                                        Itinerary  →  sessionStorage  →  /trip
```

`lib/itinerary/` imports nothing from React and touches no DOM — both the AI path
and the deterministic path end at the same `finishItinerary()`, so a trip looks and
totals identically regardless of which one built it.

## How the AI provider router works

Phase 4.1's contribution: which AI answers a request is no longer hardcoded to one
provider. `lib/ai/planWithProviders.ts` is the one control-flow shared by both
generation and modification — try each configured provider in order; within a
provider, validate what comes back and repair up to twice *with that same provider*;
if a provider fails outright (rate limit, timeout, auth error) or never converges
after repairs, move to the next one. Nothing calls every provider — it's strict
sequential failover, never a fan-out.

```
lib/ai/
  providers/
    types.ts       AIProvider interface — isAvailable(), complete(system, userPrompt, jsonSchema)
    gemini.ts      thin wrapper around the untouched geminiClient.ts
    openaiOAuth.ts  local "Sign in with your ChatGPT account" — see below
    openrouter.ts  Phase 4.2 — OpenRouter's free-model router, see below
    errors.ts      status-code classification, reusable by any openai-SDK-based provider
                    (openaiOAuth.ts and openrouter.ts both use it)
  providerRouter.ts     reads AI_PROVIDER_ORDER, wires provider names to instances
  planWithProviders.ts  the shared call → validate → repair(×2) → next-provider loop
```

**The default order is `openai-oauth → openrouter → gemini`**, configurable via
`AI_PROVIDER_ORDER` (comma-separated). An unconfigured or genuinely-unavailable
provider is skipped for free — `isAvailable()` is a cheap, side-effect-free
credential-presence check, never a network call — so a machine with only a Gemini
key configured behaves exactly like Phase 3.1 did.

**A provider can opt into a total time budget.** `AIProvider.timeoutMs` (optional —
only `openrouter.ts` sets it, via `OPENROUTER_TIMEOUT_MS`, default 60s) covers that
provider's *entire* attempt sequence for one plan — the initial request and every
repair, combined — not a fresh clock per call. `planWithProviders.ts` creates one
`AbortController` per provider, starts a single timer for the whole sequence, and
passes its `signal` into every attempt; whichever attempt is in flight when the
budget elapses is actually cancelled (`OpenRouterProvider` forwards `signal` straight
into the `openai` SDK call, with the SDK's own retrying turned off via
`maxRetries: 0` so Voyage's repair loop is the only retry mechanism in play), and the
provider reports the normal `timeout` failure reason — `planWithProviders` then moves
to the next provider exactly as it would for any other failure. Gemini and the local
OpenAI OAuth adapter don't set `timeoutMs`; they're unchanged, relying solely on
their own existing per-call timeout.

**Every provider returns the exact same shape.** `AIProvider.complete()` takes a
system prompt, a user prompt, and a JSON Schema, and returns either parsed JSON or a
normalized failure reason (`missing_credentials`, `rate_limited`, `timeout`,
`invalid_response`, …) — never a Gemini response type or an OpenAI response type.
`generateAIItinerary.ts` and `modifyItinerary.ts` build the prompt/schema once, hand
it to `planWithProviders`, and process whatever validated plan comes back completely
provider-agnostically — see [How AI planning works](#how-ai-planning-works) and
[How conversational editing works](#how-conversational-editing-works) for what
happens on either side of that boundary, which Phase 4.1 left unchanged.

**A third provider — DeepSeek — was built, live-tested, and removed** in Phase 4.1.
It's an OpenAI-Chat-Completions-compatible API (`baseURL: 'https://api.deepseek.com'`,
model `deepseek-v4-flash`), and the adapter worked: it correctly reached the real
API and correctly classified real HTTP responses. But DeepSeek's API has no free
tier — it's pay-as-you-go — and the available test key had no balance
(`402 Insufficient Balance` on every real call). Rather than ship a provider Voyage
can't actually run on, it was removed outright.

**OpenRouter fills the gap DeepSeek left, added in Phase 4.2.** It's also an
OpenAI-Chat-Completions-compatible API (`baseURL: 'https://openrouter.ai/api/v1'`,
verified live against openrouter.ai/docs), authenticated with a Bearer
`OPENROUTER_API_KEY` — reusing the same official `openai` SDK already installed for
`openaiOAuth.ts`, and the same `classifyOpenAICompatibleError()` for turning its
responses into the normalized failure set. The model, `OPENROUTER_MODEL`, defaults to
`openrouter/free` — OpenRouter's own router that randomly selects a free model per
request, filtered to ones that support what the request needs (here: structured JSON
output), so this provider doesn't break when one specific free model rotates out of
availability. `openrouter/auto` was deliberately not used — it can route to paid
models and bill the account, defeating the point of a free fallback.

Voyage requests OpenRouter's `response_format: json_schema` structured-output mode,
but — per OpenRouter's own docs — "exact compliance is not guaranteed on every
endpoint," since enforcement depends on whichever underlying free model got picked.
Nothing here is trusted on that basis: the schema is also spelled out in the prompt as
a backup, exactly like the OpenAI OAuth adapter already does, and
`validateAIPlan.ts`/`validateModificationPlan.ts` remain the sole authority on whether
a response is acceptable, identical to every other provider. Free-tier limits
(verified live, subject to change on OpenRouter's side): 50 requests/day per account
until $10 in credits has ever been purchased (1000/day after), 20 requests/minute on
`:free` models. Unless the account's OpenRouter privacy settings opt out, prompts sent
to free models may be used by the underlying provider for training — Voyage already
sends only destination-scoped catalogue candidates and trip preferences to any AI
provider, never personal data (see [How AI planning works](#how-ai-planning-works)
below), but the opt-out itself is an OpenRouter account setting Voyage's code has no
visibility into.

**OpenAI OAuth** ("Sign in with your ChatGPT account", via the unofficial,
community-maintained [EvanZhouDev/openai-oauth](https://github.com/EvanZhouDev/openai-oauth)
v2) is **local-only in this phase**. Run `npx openai-oauth login` once to store
credentials at `~/.codex/auth.json`; Voyage picks them up automatically, with
`isAvailable()` doing nothing more than `fs.existsSync()` on that path — the
credential contents are never read, logged, or touched to determine availability.
The project's hosted **"Sign in with ChatGPT"** flow exists but requires every
visiting traveller to install a browser extension (credentials are request-bound,
sent from the browser per-request) — not reasonable to require of anonymous public
users, so it isn't wired up here. The `AIProvider` seam is exactly what a future
hosted adapter would implement without touching the router or the rest of the engine.
Model selection: `OPENAI_OAUTH_MODEL` if set, else the account's own `/v1/models`
list is queried once and cached (models are ChatGPT-plan-specific and discovered
dynamically, not fixed).

**Failure folds down to the same outer shape as always.** `AIFailureReason` /
`ModificationFailureReason` (`no_api_key`, `request_failed`, `timeout`,
`invalid_response`, `validation_failed`, plus `unsupported` for modification) are
unchanged from Phase 3/4 — `generateAIItinerary.ts`/`modifyItinerary.ts` fold the
router's per-provider attempt log down to one of these once every configured
provider is exhausted, so `route.ts`, `TripSidebar`'s fallback note, and every
existing test keep working without modification. If literally nothing was even
available, that's still `no_api_key`, exactly as it always has been.

## How AI planning works

The AI is the **planner**, never the source of truth. It never returns a name, an
address, a price, or a rating — only catalogue ids. See
[`docs/DATA-INTEGRITY.md`](docs/DATA-INTEGRITY.md) §8–10 for the binding requirement
this implements.

Structured output is requested via a JSON Schema wherever the provider supports it
(native, guaranteed for Gemini; requested but not guaranteed for OpenRouter; spelled
out in-prompt as a backup for OpenAI OAuth and OpenRouter both — see
[How the AI provider router works](#how-the-ai-provider-router-works)) — never by
parsing free-form text out of a prose response. Whatever comes back is validated
identically regardless of which provider answered or how strictly it honoured the
schema — see below.

```
lib/ai/
  candidatePool.ts     destination-scoped shortlist shown to the model — id, name,
                        category, area, interests, tags, tier, cost, duration; no
                        description, rating, image, or address
  itineraryPrompt.ts    system + user prompt, and the day-by-day pace brief
  itinerarySchema.ts    the JSON Schema the response is constrained to:
                        { day, activityIds }[] — the entire surface the model
                        can write through
  generateAIItinerary.ts   orchestration: planWithProviders → resolve → budget fit
                            → finishItinerary
  validateAIPlan.ts     the hard gate — see below
  resolveAIPlan.ts      turns approved ids into a real day, by reusing scheduleDay
  geminiClient.ts        the untouched Phase 3.1 Gemini transport, now called only
                         from providers/gemini.ts
  planTrip.ts           the client's only entry point into generating a trip: POSTs
                         to the API route, falls back to the local deterministic
                         engine only if the network itself is unreachable

  modifyItinerary.ts     Phase 4: planWithProviders → apply → commit, for edits
  modifyTypes.ts         the modification contract: scope, operations, constraints
  modificationSchema.ts  the JSON Schema a modification response is constrained to
  modificationPrompt.ts  system + user prompt for an edit request
  validateModificationPlan.ts   the hard gate on a modification plan — see below
  applyModification.ts   applies an approved plan through the real engine, atomically
  buildConfirmationSummary.ts   the "what changed" message — read off the real diff,
                         never model-authored
  modifyTrip.ts          the client's only entry point into editing a trip
```

**The model never sets a clock time.** It returns an ordered list of catalogue ids
per day; `resolveAIPlan.ts` hands each day's chosen templates to the same
`scheduleDay()` the deterministic engine uses, so arrival/departure fixtures, meal
windows, travel buffers, and the day's hard stop are enforced by the same tested
code either way. This is also why chronology, overlap, and duration-fit are never
separately checked in `validateAIPlan.ts` — they hold by construction, not by
inspecting the model's arithmetic.

**What `validateAIPlan.ts` actually gates**, before anything is scheduled:

- every id resolves against the catalogue, and belongs to the requested destination
- every day 1..N is present exactly once, no day numbers repeat or fall outside range
- no non-meal id is used twice across the trip (meals may reasonably repeat)
- each day's activity count roughly matches the traveller's pace
- every chosen interest is represented somewhere in the plan

A plan that fails any of these never reaches the scheduler. It goes back to the
*same provider* with a structural explanation of what was wrong — up to two repair
attempts — and if it still doesn't converge, `planWithProviders` moves to the next
configured provider. Once every provider is exhausted, the request falls back to
`generateItinerary()`, the same deterministic engine from Phase 2, so the traveller
always gets a real trip back. `TripSidebar` shows a quiet note ("Voyage used its
backup planner for this trip") whenever a fallback was used; it never explains why
or which providers were tried.

**The server never trusts a client-shaped `TripRequest`.** `POST
/api/generate-itinerary` receives primitive fields only — a `destinationId`, an
`interestIds` list, plain numbers — and `parseTripRequest` in
`app/api/generate-itinerary/route.ts` re-resolves everything against Voyage's own
data. A client cannot inject a fabricated destination, an invented interest label,
or an out-of-range budget by shaping its JSON a certain way. Every provider's
credentials (`GEMINI_API_KEY`, the local OpenAI OAuth file) are read only inside
that provider's own adapter, server-side, and are never sent to the browser.

## How conversational editing works

`/trip`'s sidebar has a **Change your trip** panel — suggested prompts plus a free-text
box — that lets a traveller edit an already-generated itinerary in their own words.
This is not a second AI pipeline bolted onto the first: it is the same
call → validate → repair (max 2) → commit shape as generation, against a deliberately
smaller contract, because an edit only ever needs to say what changed.

```
Existing Itinerary + instruction
        ↓
POST /api/modify-itinerary        ← re-resolves the TripRequest and every
        ↓                            catalogue id in the client's itinerary,
  modifyItinerary()                  exactly like /api/generate-itinerary does
        ↓
  planWithProviders()  →  ModificationPlan { scope, operations[], constraints? }
        ↓                  (openai-oauth → openrouter → gemini, sequential failover)
        ↓
validateModificationPlan()        ← the hard gate — see below
        ↓
applyModification()               ← operations through lib/itinerary/mutations.ts,
        ↓                            constraints through the real scheduler/fitToBudget
  candidate Itinerary
        ↓
  ok?  →  yes → commit, persist, confirm
       →  no  → discard candidate, current itinerary is untouched
```

**What the model may return.** Never a new itinerary — a short list of operations
against catalogue ids (`add_activity`, `remove_activity`, `replace_activity`,
`move_activity`), plus up to two mechanical constraints (`notBeforeClock` /
`notAfterClock` for timing requests, `budget` for budget requests). "Make Day 3 more
relaxed" becomes concrete `remove_activity` operations on day 3, chosen by the model
from what is actually scheduled there — there is no separate "pace" operation to
half-implement, because the real translation is fewer real activities, not an
abstract dial. A request the catalogue genuinely can't satisfy — "add the best
restaurant in Shinjuku" with nothing suitable on hand — comes back as `unsupported`
rather than a guess; Voyage never shows that text verbatim, only its own fixed,
on-brand clarification.

**What `validateModificationPlan.ts` gates**, before anything is applied: every id
resolves against the catalogue and the trip's destination; every operation's day is
in range and inside the declared `scope`; an id being removed or replaced is actually
on that day; an id being added isn't already used elsewhere in the trip (meals
excepted — they may repeat); constraints are well-formed and in range. It simulates
the whole operation list against the itinerary's real current state, in the same
order `applyModification.ts` will apply them, so "already removed by an earlier
operation in this same plan" is caught too, not just conflicts with what existed
before the request.

**Applying a plan never touches the model again.** `add_activity` and `move_activity`
reschedule the affected day through the exact same `scheduleDay()` the deterministic
engine and `resolveAIPlan.ts` use — so if a candidate genuinely doesn't fit (wrong
time of day, no time left), that's reported back as a concrete, repairable issue
rather than silently doing nothing. `remove_activity`/`replace_activity` reuse the
existing `lib/itinerary/mutations.ts` functions unchanged. A `budget` constraint runs
the real `fitToBudget()` over the whole trip; a timing constraint re-lays only the
scoped days out under an adjusted `dayStart`/`dayEnd` — every other day is returned
byte-for-byte untouched, which is the "minimal necessary change" requirement made
structural rather than aspirational.

**Nothing commits until it's atomic.** `applyModification.ts` builds the candidate
itinerary in memory; only a fully-applied, still-coherent result (no day left with
zero activities) is ever returned. Any failure — an id that doesn't fit, a plan that
never validates after two repairs from every configured provider, every provider
unreachable, a rate limit — leaves the traveller's current itinerary exactly as it
was, with an on-brand message and no partial edit. There is no deterministic fallback
for a modification (unlike generation): an edit that can't be safely made just
doesn't happen.

**The confirmation is never model-authored.** `buildConfirmationSummary.ts` reads the
real before/after diff — which catalogue templates were added or removed, the actual
new `BudgetStatus` — and writes the summary from that. Undo keeps exactly one prior
itinerary in memory (not a history stack, and not persisted) so "Undo this change"
restores the exact previous state; refreshing the page starts a new session and drops
that single undo slot by design.

## Routes

| Route    | What it is                                                            |
| -------- | --------------------------------------------------------------------- |
| `/`      | Landing page                                                          |
| `/plan`  | Six validated steps plus a review screen; builds a real itinerary      |
| `/trip`  | The generated itinerary — day selector, timeline, drawer, sidebar      |
| `/trips` | Saved trips collection (still static data)                            |
| `404`    | Branded not-found page                                                |

## How the deterministic engine works

The AI planner (above) is tried first. This is the engine underneath it — both the
repair-loop fallback and the direct path when no API key is set.
`generateItinerary(request, { variant })` runs five stages:

1. **Rank** — `activityMatcher.ts` scores every activity in the destination's
   catalogue against the request. An interest match is worth `+10` and dominates
   everything else; tags add `+5`; sitting at the traveller's spending level adds
   `+6` while each tier above it costs `−14`. Families
   lose points on nightlife and very long days.
2. **Schedule** — `scheduleActivities.ts` walks a clock from the day's start,
   dropping meals in when their window arrives and filling the gaps with the
   best-scoring activity that fits: right period of day, short enough for the time
   left, and preferably in the neighbourhood you are already standing in. Day one is
   built around the flight, the transfer, and check-in; the last day is worked
   backwards from the departure time.
3. **Cost** — `budgetEstimator.ts` totals accommodation (nightly rate × nights ×
   rooms × the destination's cost index), food (the meals actually scheduled plus
   an allowance for the slots the plan doesn't fill), local transport and the
   airport transfers, and the real per-person cost of every scheduled experience.
   Each line means one thing: a dinner is charged to food, never twice.
4. **Fit** — `budgetFitter.ts` treats the budget as a real constraint. While the
   trip is over, it trades the costliest choice for the best cheaper alternative
   that still matches the traveller's interests, biggest saving first. Only when
   a packed week has exhausted the catalogue does it drop paid experiences, never
   below three things to do per day, and it keeps those cuts only if they
   actually reach the budget. When even the cheapest workable trip costs more, it
   leaves the plan whole and reports `over_budget` with costed ways out.
5. **Name** — days are titled from their dominant category and neighbourhood.

**Determinism.** No `Math.random()` anywhere. When two activities score equally, a
stable FNV-1a hash of the id plus the variant number breaks the tie — so the same
request always produces the same trip, and "Regenerate" reshuffles only among
activities the engine considered equally good.

**Pace really changes the plan.** `pacing.ts` sets headline activities per day
(relaxed 2, balanced 4, packed 6), buffers between stops, day start and end, whether
breakfast is a sit-down meal, and how hard to bias towards staying in one
neighbourhood.

## How the destination catalogue works

A `Destination` (`lib/types.ts`) is a **city**, not a country — `country`/`countryId`
are metadata on the city record, not a separate parent entity. `id` (e.g. `'hanoi'`)
is the stable identifier used everywhere (URLs, sessionStorage, activity ids);
`countryId` (e.g. `'vietnam'`) is a second stable, kebab-case field used only for
grouping, decoupled from `country` (the display name, e.g. `'Vietnam'`) so a display
rename can never silently split or merge a country group. Every `ActivityTemplate.id`
is `${destinationId}-${draftId}` (e.g. `tokyo-senso-ji`), produced by the `make()`
helper in `lib/data/activities/shared.ts` — the same helper across every city file.

**Supported countries and cities** — 15 countries/territories, 23 destinations:

| Country/territory | Cities |
| --- | --- |
| Japan | Tokyo, Osaka, Kyoto |
| South Korea | Seoul, Busan, Jeju |
| Hong Kong | Hong Kong |
| Vietnam | Hanoi, Ho Chi Minh City, Da Nang |
| Singapore | Singapore |
| Macau | Macau |
| Thailand | Bangkok, Phuket, Chiang Mai |
| Taiwan | Taipei |
| Malaysia | Kuala Lumpur |
| Indonesia | Bali |
| France | Paris |
| Spain | Barcelona |
| United States | New York |
| Italy | Amalfi Coast *(no catalogue yet — see below)* |
| Portugal | Lisbon *(no catalogue yet — see below)* |

**Catalogue availability is derived, never stored.** `isPlannable(destinationId)` /
`activitiesFor(destinationId).length > 0` (`lib/data/activities/index.ts`) is the
single source of truth for "can Voyage plan a trip here" — there is deliberately no
`supported: boolean` flag on `Destination` that could drift out of sync with the
actual activity files. Amalfi Coast and Lisbon have real `Destination` records
(a real airport, a real arrival area, a real cost index) but zero activity files, so
they resolve as a valid destination and then refuse honestly at generation time —
the same "not yet planned" pattern the catalogue has used since before Phase 5, now
also the pattern for any future destination whose data isn't ready yet, rather than
ever shipping thin or guessed content.

**Cross-destination and fabricated ids are rejected the same way regardless of scale.**
`validateAIPlan.ts`/`validateModificationPlan.ts` resolve every AI-selected id via
`getTemplate(id)` and compare the resolved template's own `destinationId` field
against the request's destination — this is a data lookup, not a string-prefix
check, so it doesn't get weaker as more destinations are added. A real id from the
wrong destination fails with `wrong_destination`; an id that doesn't exist anywhere
fails with `unknown_id`; both are enforced identically whether the catalogue has 6
cities or 23.

**Sourcing.** Every new activity added in Phase 5 is a real, well-known place —
nothing is invented — but per `docs/DATA-INTEGRITY.md`, the large majority still ship
`verification.status: 'unknown'` with cost/travel figures marked `estimated`, exactly
like 100% of the catalogue before Phase 5. A small number of flagship, unambiguous
landmarks (one or two per Phase 5 city, where a genuine official source was actually
reachable) carry `status: 'verified'` with a real `sourceUrl` — fetched directly
during Phase 5, not recalled from model knowledge — pointing at an official tourism
board or the venue's own site (e.g. Gardens by the Bay's own site for Singapore, the
Macao Government Tourism Office for the Ruins of St. Paul's, Korea Tourism
Organization for Haeundae Beach and Seongsan Ilchulbong). See each city file's own
doc comment in `lib/data/activities/` for exactly which entries are verified and
against what.

**Adding a new destination:**

1. Add (or extend) a file in `lib/data/destinations/<country>.ts` exporting a
   `Destination[]`, using a real airport/arrival-area name and a reasoned
   `costIndex` — no invented flight numbers, only the same planning-assumption
   gateway block every existing destination already uses.
2. Import and spread it into `destinations` in `lib/data/destinations/index.ts`.
3. Add a file in `lib/data/activities/<city>.ts` calling `make(destinationId, [...])`
   with real, well-known activities — never a fabricated venue, price, rating, or
   address; unsourced entries default to `UNSOURCED` automatically.
4. Import and spread it into `activityTemplates` in `lib/data/activities/index.ts`.
5. Run `npm run check:data` — it enforces uniqueness, cross-referencing, and every
   data-integrity rule in `docs/DATA-INTEGRITY.md` against the new file automatically.

Nothing in the scheduler, budget fitter, AI prompt/validation/resolution, provider
router, or destination-selector UI needs to change — every one of them already reads
destinations and activities generically. This is the whole point of the Phase 5
architecture: destination growth is a data change.

## Architecture

```
lib/
  types.ts              the domain contract — everything is typed against this
  dates.ts  format.ts   local-date and presentation helpers
  builder/
    state.ts            BuilderState + toTripRequest()
    validation.ts       per-step rules, written in the interface's voice
  itinerary/
    index.ts            the engine's public surface
    generateItinerary.ts  orchestration + ItineraryError + finishItinerary()
    activityMatcher.ts    scoring and ranking
    scheduleActivities.ts day layout, fixtures, day naming, rescheduling
    budgetEstimator.ts    cost roll-up
    budgetFitter.ts       swaps the plan down to the budget, or says it can't
    mutations.ts          replace / remove / add / find alternatives / pace override —
                          every hand- or AI-edit primitive reuses these
    pacing.ts  hash.ts    pace profiles, meal windows, deterministic tie-break
  ai/
    candidatePool.ts      destination-scoped shortlist shown to the model
    itineraryPrompt.ts    system + user prompt, pace briefs
    itinerarySchema.ts    the one tool the model may call to generate a trip
    generateAIItinerary.ts  planWithProviders → validate → resolve → budget fit
    validateAIPlan.ts     the hard gate — ids, coverage, duplicates, pace, interests
    resolveAIPlan.ts      approved ids → a real day, via the deterministic scheduler
    geminiClient.ts       the Phase 3.1 Gemini transport, called from providers/gemini.ts
    planTrip.ts           the client's only entry point into planning a trip
    modifyItinerary.ts    Phase 4: planWithProviders → validate → apply → commit, for edits
    modifyTypes.ts  modificationSchema.ts  modificationPrompt.ts   the edit contract
    validateModificationPlan.ts  applyModification.ts  buildConfirmationSummary.ts
    modifyTrip.ts         the client's only entry point into editing a trip
    providers/            AIProvider implementations, see types.ts, gemini.ts,
                          openaiOAuth.ts, openrouter.ts (Phase 4.2), errors.ts
    providerRouter.ts     Phase 4.1 — AI_PROVIDER_ORDER, provider name → instance
    planWithProviders.ts  Phase 4.1 — the shared call/validate/repair/failover loop
  storage/
    trip.ts             sessionStorage for the trip, localStorage for favourites
  data/
    destinations/        Phase 5 — one file per country/territory (japan.ts,
                          vietnam.ts, ...), aggregated by index.ts. 23
                          destinations across 15 countries; 21 have a
                          catalogue, 2 (Amalfi, Lisbon) are real records with
                          no activities yet — the honest "not yet planned"
                          pattern, not a fabricated placeholder
    activities/           Phase 5 — one file per city, aggregated by
                          index.ts; `shared.ts` holds the `make()` helper and
                          the data-integrity contract every record follows.
                          359 curated activities; every record carries a
                          `verification` block, `make()` throws on an
                          unsourced rating, and a handful of flagship
                          activities per Phase 5 city are genuinely
                          `verified` against an official tourism-board/venue
                          page fetched during that phase — see
                          [How the destination catalogue works](#how-the-destination-catalogue-works)
    preferences.ts      interests, traveller types, paces, budget tiers
    sampleTrip.ts       the request behind the example itinerary

app/
  api/generate-itinerary/route.ts   re-resolves a wire TripRequest, calls the AI
                                     planner (now provider-agnostic), falls back to
                                     the deterministic engine
  api/modify-itinerary/route.ts     re-resolves a client itinerary, calls
                                     modifyItinerary() — provider credentials
                                     (GEMINI_API_KEY, OPENROUTER_API_KEY, the
                                     local OpenAI OAuth file) are read only
                                     inside their own adapters under
                                     lib/ai/providers/

components/
  builder/  BuildingOverlay, ProgressSteps, the six step components, TripSummary
  trip/     TripView, useTripState (the only React↔engine bridge), DaySelector,
            ItineraryTimeline, ActivityCard, ActivityDetail, TripSidebar,
            ModifyTripSection (the Phase 4 "Change your trip" panel)
  ui/       Button, Notice, Reveal, SectionHeading, PreferenceChip, JourneyRail
```

## What is persisted

| Thing                   | Where            | Lifetime                                  |
| ------------------------ | ---------------- | ------------------------------------------ |
| Generated trip            | `sessionStorage` | Survives refresh; gone with tab            |
| Which planner built it    | `sessionStorage` | Same lifetime as the trip; drives the quiet fallback note |
| Builder answers           | `sessionStorage` | Restores the builder mid-flow              |
| Favourites                 | `localStorage`   | Outlasts the session                       |
| Undo-last-modification state | in-memory only  | One prior itinerary; gone on refresh, deliberately not persisted |

All reads happen after mount, never during render, so the server and client agree.
`lib/storage/trip.ts` is small, boring functions by design — swap them for real
account-backed persistence once there is an account to persist trips against.

## Design

Unchanged from Phase 1: deep petrol + golden hour + glacier paper, Bodoni Moda /
Schibsted Grotesk / IBM Plex Mono, and the dashed rail-and-node motif wherever the
content is genuinely a sequence — now including the builder's progress spine and the
building overlay's checklist. Validation uses the palette's gold rather than a
warning red; nothing here is an emergency.

## Imagery

Plates are brand-tinted `placehold.co` placeholders treated in CSS. Replace the
`image` field in `lib/data/*` with a photo URL and the treatment keeps working as a
colour grade.

## Data integrity — read before touching any of this

**[`docs/DATA-INTEGRITY.md`](docs/DATA-INTEGRITY.md)** is a binding product
requirement: Voyage must never present fabricated travel information as factual.
Every fact is `verified`, `estimated`, or `unknown`; the model's own knowledge
counts as none of them; the planner returns catalogue ids rather than inventing
activity records; and an unsupported destination gets an honest refusal instead
of an improvised trip.

Phase 2.5 was the cleanup pass that made the shipped data comply: ratings
removed, prices and travel times labelled as estimates, checkable claims taken
out of every description, unverifiable restaurant names generalised, and
`verification` metadata attached to every record. Section 14 of that document
records exactly what is and is not claimed. `npm run check:data` fails the build
if any of it comes back.

## Security — AI providers

- Every provider's credentials are read only inside that provider's own file under
  `lib/ai/providers/`, server-side, never sent to the browser.
- The OpenAI OAuth provider's `isAvailable()` is a filesystem existence check
  (`fs.existsSync` on `~/.codex/auth.json`) — the file is never opened, parsed, or
  logged just to decide whether the provider is usable. OpenRouter and Gemini's
  `isAvailable()` are equally cheap — a `Boolean(process.env.OPENROUTER_API_KEY)` /
  `Boolean(process.env.GEMINI_API_KEY)` presence check, no network call.
- No provider output is trusted directly: every plan — regardless of which provider
  produced it — goes through the exact same `validateAIPlan.ts` /
  `validateModificationPlan.ts` hard gate before anything is scheduled or applied.
  Providers cannot create catalogue records, cannot modify verification status, and
  cannot bypass scheduling or budget fitting; see
  [How the AI provider router works](#how-the-ai-provider-router-works).
- Raw provider errors never reach the client — each adapter classifies its own
  errors into the normalized `ProviderFailureReason` set before anything is logged
  or returned, and only a coarse, on-brand reason (never provider name, status code,
  or response body) ever reaches `TripSidebar`/`ModifyTripSection`.
- `AI_PROVIDER_ORDER` can exclude any provider outright — useful for a machine that
  has local OpenAI OAuth credentials that shouldn't be used for this project (see
  the Phase 4.1 final report for exactly this situation and how it was handled).
- OpenRouter is a third party: Voyage sends it only destination-scoped catalogue
  candidates (id, name, category, interests — never traveller-identifying data) and
  the trip preferences needed to plan, exactly what it already sends Gemini and
  OpenAI OAuth. Free-model requests may be used by the underlying provider for
  training unless the OpenRouter account opts out in its own privacy settings — an
  account-level setting outside this codebase; see
  [How the AI provider router works](#how-the-ai-provider-router-works).

## What comes next

- **Hosted OpenAI sign-in** — the `AIProvider` interface is what a future
  `@openai-oauth/react`-based adapter would implement; not wired up in Phase 4.1
  because it requires every visiting traveller to install a browser extension.
- **Modification history** — Phase 4 deliberately keeps one undo slot in memory, not
  a history stack. A real history is a natural next step once there's somewhere to
  persist it.
- **Persistence / accounts** — `lib/storage/trip.ts`, and `/trips` still reads static
  data. There are no accounts, so nothing survives a cleared browser today —
  including undo, and the "last edit" itself once the tab closes.
- **Share / Save / Export** — labelled in the sidebar as not yet built.
- **Live data, maps, booking** — no maps, places, flights, hotels, weather, or
  booking are wired up. Travel times are estimates carried on each activity.
  `docs/DATA-INTEGRITY.md` §7 and §10 describe the seam a real provider plugs into
  without changing this architecture.
- **Further destination coverage** — Phase 5 reached 15 countries / 23 destinations
  (21 catalogued). The countries named in the Phase 5 brief but not yet added
  (Philippines, China, UAE, plus further cities in France/Italy/Indonesia) are a
  natural next batch, following the exact same "real `Destination` record, real
  catalogued activities, honest refusal if the data isn't ready" pattern documented
  in [How the destination catalogue works](#how-the-destination-catalogue-works) —
  not an architecture change.

## QA

```bash
npm run check:data                      # data integrity — fails on fabricated fields
npm run check:engine                    # 64 deterministic-generator scenario tests
npm run check:ai                        # 95 AI-planning-path tests, no network
npm run check:modify                    # 67 conversational-editing tests, no network
npm run check:provider-router           # 70 provider ordering/failover tests, no network
node flow-check.mjs [--mobile]          # plans a trip, edits it, end to end in a browser
node nav-check.mjs                      # every route + in-page anchors
node interaction-check.mjs [--mobile]   # builder + itinerary smoke test
node screenshot.mjs http://localhost:3000 label [--mobile|--tablet] [--full] [--at=#sel]
```

Screenshots land in `temporary screenshots/` (git-ignored). Every script reports
console errors.

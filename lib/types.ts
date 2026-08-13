/**
 * Shared domain types.
 *
 * Two layers matter here:
 *
 *  - `ActivityTemplate` is catalogue data — a thing you can do in a place. It
 *    has no clock time because it hasn't been scheduled yet.
 *  - `Activity` is a *scheduled* template: the same thing, placed on a day at a
 *    time, with travel buffered in. This is what the UI renders.
 *
 * The generator in `lib/itinerary/` turns a `TripRequest` plus a pool of
 * templates into an `Itinerary`. It imports nothing from React.
 */

// ------------------------------------------------------------ verification

/**
 * How well Voyage knows a piece of information. See `docs/DATA-INTEGRITY.md`.
 *
 *  - `verified` — came from a named authoritative source we can point at.
 *  - `estimated` — Voyage worked it out. Legitimate, and must be labelled ours.
 *  - `unknown` — we cannot support it. Omit it or say so; never fill the gap.
 *
 * There is no fourth state, and the model's own knowledge is none of them.
 */
export type VerificationStatus = 'verified' | 'estimated' | 'unknown'

/** Fields whose confidence can differ from the record's. */
export type VerifiableField =
  | 'cost'
  | 'description'
  | 'hours'
  | 'rating'
  | 'travelMinutes'
  | 'location'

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
   * estimate. A field is never treated as better-verified than its record —
   * `scripts/data-check.ts` enforces that.
   */
  fields?: Partial<Record<VerifiableField, VerificationStatus>>
}

export type CostTier = 'budget' | 'comfort' | 'premium'

export type TimeOfDay = 'morning' | 'afternoon' | 'evening'

export type MealSlot = 'breakfast' | 'lunch' | 'dinner'

export type Destination = {
  id: string
  name: string
  /** Display name of the country/territory. Not stable — group by `countryId` instead. */
  country: string
  /**
   * Stable, kebab-case grouping key (e.g. `'japan'`, `'south-korea'`,
   * `'hong-kong'`), decoupled from the display name in `country` so a rename
   * of the latter can never silently break grouping. One `countryId` can
   * cover several `Destination` (city) records — see `lib/data/destinations/`.
   */
  countryId: string
  /**
   * ISO 3166-1 alpha-2. Rendered as a mono badge rather than a flag emoji —
   * Windows has no flag glyphs and falls back to bare letters.
   */
  code: string
  /** Broad geographic grouping, e.g. `'East Asia'`, `'Southeast Asia'`, `'Europe'`. */
  region: string
  /** Decimal coordinates, printed as the mono label on plates. */
  coords: string
  blurb: string
  /** Best window to go — used as the editorial caption. */
  season: string
  /** Hex used to tint the placeholder plate. Swap `image` for a real photo. */
  tint: string
  image: string
  /**
   * Required whenever `image` is a real photograph rather than the branded
   * `placehold.co` plate — the page the photo was verified to actually come
   * from. `scripts/data-check.ts` rejects any non-placeholder image host that
   * doesn't carry this. See `docs/DATA-INTEGRITY.md`.
   */
  imageCredit?: { sourceName: string; sourceUrl: string }
  /** How the trip starts and ends. Drives the day-one and final-day fixtures. */
  gateway: {
    airport: string
    /** Where the airport transfer drops you. */
    arrivalArea: string
    transferMinutes: number
    transferLabel: string
    /** Per-person transfer estimate, PHP. */
    transferCost: number
    /** Local time the inbound flight lands, 24h. */
    arrivalTime: string
    /** Local time the outbound flight leaves, 24h. */
    departureTime: string
  }
  /**
   * Local price level relative to Tokyo (1.0). Scales accommodation, food, and
   * transport estimates so a week in Bali doesn't cost the same as a week in
   * New York.
   */
  costIndex: number
  /**
   * Covers the blurb and the gateway block. Arrival and departure times are
   * planning assumptions, not booked flights — Voyage does not sell travel.
   */
  verification: Verification
}

export type Interest = {
  id: string
  label: string
  glyph: string
  /** One line explaining what picking this changes about the itinerary. */
  effect: string
}

export type TravelerTypeId = 'solo' | 'couple' | 'friends' | 'family'

export type TravelerType = {
  id: TravelerTypeId
  label: string
  description: string
  icon: 'user' | 'heart' | 'users' | 'home'
}

export type TravelStyleId = 'relaxed' | 'balanced' | 'packed'

export type TravelStyle = {
  id: TravelStyleId
  label: string
  description: string
  /** Activities planned per day at this pace. */
  perDay: string
}

export type AccommodationId = 'budget' | 'midrange' | 'luxury' | 'boutique'

export type AccommodationTier = {
  id: AccommodationId
  label: string
  description: string
  nightly: string
  /** Base cost per room per night in PHP, before the destination cost index. */
  baseNightly: number
}

export type BudgetPreset = {
  id: string
  label: string
  amount: number
  description: string
}

export type ActivityCategory =
  | 'Travel'
  | 'Food'
  | 'Culture'
  | 'Nature'
  | 'Photography'
  | 'Shopping'
  | 'Nightlife'
  | 'Stay'

/** Catalogue entry: something you can do, not yet scheduled. */
export type ActivityTemplate = {
  id: string
  name: string
  destinationId: string
  category: ActivityCategory
  /** Neighbourhood or district. Used to keep a day geographically coherent. */
  area: string
  location: string
  description: string
  durationMinutes: number
  /** Per-person estimate in PHP. 0 means free. */
  estimatedCost: number
  /** Local-currency label shown to the traveller, e.g. "¥500". */
  priceLabel: string
  /** Periods this works in. Empty means it works any time. */
  bestTime: TimeOfDay[]
  /** Interest ids this satisfies — the primary matching signal. */
  interests: string[]
  /** Softer signals: matched against interest ids for a smaller bonus. */
  tags: string[]
  /** Which budget level this belongs to. Gates it against the user's budget. */
  tier: CostTier
  /** Typical minutes to reach this from elsewhere in the city. */
  travelMinutes: number
  /** Set when the activity is a sit-down meal the scheduler can slot. */
  mealSlot?: MealSlot
  /**
   * Only ever set when `verification.fields.rating === 'verified'` and a source
   * is named. `make()` in `lib/data/activities.ts` throws otherwise — an
   * invented rating is the most persuasive lie this product could tell.
   */
  rating?: number
  glyph: string
  tint: string
  image: string
  /** Required, so a record cannot exist without declaring what we know. */
  verification: Verification
}

/** A template placed on a day at a time. */
export type Activity = {
  id: string
  /** Absent on generated fixtures (arrival, check-in, departure transfer). */
  templateId?: string
  /** 24h clock, e.g. "14:30". Formatted for display at the edge. */
  time: string
  /** 24h clock the activity ends. */
  endTime: string
  title: string
  glyph: string
  location: string
  /** Minutes. Formatted by `formatDuration`. */
  duration: number
  /** Local currency string as shown to the traveller. */
  cost: string
  /** Per-person estimate in PHP, used by the budget roll-up. */
  estimatedCost: number
  category: ActivityCategory
  area: string
  rating?: number
  description: string
  tint: string
  image: string
  /** Minutes of travel budgeted before this activity. Always an estimate. */
  travelMinutes: number
  /** Carried through from the template so nothing is lost on the way to the UI. */
  verification: Verification
  /** Fixtures can't be replaced or removed — the flight is the flight. */
  fixed?: boolean
  /**
   * Set only when `time` (and therefore `endTime`) falls on a different
   * calendar day than day 1 of this itinerary day — e.g. a fixture anchored
   * to a very late flight pushing check-in past midnight. Absent/0 for every
   * itinerary built from today's real catalogue, since no destination's
   * gateway times are late enough to cross midnight, but the field exists so
   * a future red-eye arrival or pre-dawn departure can't silently corrupt
   * chronology once `rescheduleDay` re-lays the day after an edit — see
   * `docs/DATA-INTEGRITY.md` and `pacing.ts#absoluteStart`.
   */
  dayOffset?: number
}

export type ItineraryDay = {
  day: number
  title: string
  /** The day's dominant neighbourhood — what the day selector labels itself. */
  city: string
  /** Display date, e.g. "Sun, September 14". */
  date: string
  /** `YYYY-MM-DD`, kept so a day can be rescheduled without reparsing. */
  dateISO: string
  summary: string
  activities: Activity[]
}

export type BudgetBreakdown = {
  /** Rooms for the whole stay. */
  accommodation: number
  /** Scheduled meals, plus an allowance for the ones the plan doesn't fill. */
  food: number
  /** Non-meal experiences only. */
  activities: number
  /** Daily local transport, plus the airport transfers. */
  transport: number
  /** Party total for the whole trip, PHP. */
  total: number
  /** Total divided by head count — comparable to the builder's budget slider. */
  perPerson: number
  /** The per-person figure the traveller asked to stay under. */
  target: number
  withinBudget: boolean
}

/**
 * Whether the plan met the traveller's budget, and what to do if it didn't.
 *
 * The generator treats the budget as a real constraint and swaps expensive
 * choices down to meet it. When even the cheapest workable version of the trip
 * costs more than the traveller allowed, this says so plainly rather than
 * quietly shipping a number they can't afford.
 */
export type BudgetStatus = {
  status: 'within_budget' | 'over_budget'
  /** Per person, to compare directly against the slider. */
  estimatedCost: number
  targetBudget: number
  /** Per person, and zero when within budget. */
  difference: number
  /**
   * The per-person floor: rooms, transport, and the cheapest meals available.
   * Choosing different activities cannot get below this — only changing the
   * accommodation tier, the party size, or the length of the trip can.
   */
  unavoidable: number
  /** Activities traded for cheaper alternatives to reach this figure. */
  swapped: number
  /**
   * Paid experiences dropped once no cheaper alternative was left. Bounded so
   * no day is thinned out — a cheap day still has to be a real day.
   */
  removed: number
  /** Concrete, costed next steps. Empty when the trip is within budget. */
  suggestions: string[]
}

export type TripRequest = {
  destination: Destination
  startDate: string
  endDate: string
  travelers: {
    type: TravelerTypeId
    adults: number
    children: number
  }
  travelStyle: TravelStyleId
  interests: Interest[]
  /** Per person, PHP. */
  budget: number
  accommodation: AccommodationId
  flexibleDates: boolean
}

export type Itinerary = {
  id: string
  request: TripRequest
  /** Bumped by "Regenerate" — same request, different deterministic take. */
  variant: number
  destination: Destination
  startDate: string
  endDate: string
  title: string
  /** Areas visited, in order — feeds the journey rail. */
  route: string[]
  days: ItineraryDay[]
  estimatedCost: BudgetBreakdown
  budget: BudgetStatus
  /** ISO timestamp; only used to distinguish stored trips. */
  generatedAt: string
}

export type Trip = {
  id: string
  title: string
  cities: string[]
  country: string
  days: number
  dateRange: string
  travelers: number
  budget: string
  interests: string[]
  style: TravelStyleId
  tint: string
  image: string
  status: 'ready' | 'draft'
}

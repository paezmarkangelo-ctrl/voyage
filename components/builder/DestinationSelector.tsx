'use client'

import { useMemo } from 'react'
import { motion } from 'framer-motion'
import { Check, Search } from 'lucide-react'
import type { Destination } from '@/lib/types'
import { countries, destinations, popularDestinations } from '@/lib/data/destinations'
import { StepHeading } from './StepHeading'
import { cx } from '@/lib/format'

type Props = {
  selectedId: string | null
  query: string
  onQueryChange: (value: string) => void
  onSelect: (id: string) => void
}

export function DestinationSelector({ selectedId, query, onQueryChange, onSelect }: Props) {
  const searching = Boolean(query.trim())

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    const pool = q ? destinations : popularDestinations
    if (!q) return pool
    return pool.filter(
      (d) =>
        d.name.toLowerCase().includes(q) || d.country.toLowerCase().includes(q),
    )
  }, [query])

  /**
   * Once the catalogue spans this many countries, one flat grid stops being
   * scannable — grouping by country only kicks in for a browsed/searched
   * result set, not the six-item curated "Popular" list, which is a
   * deliberately flat quick-pick shelf.
   */
  const groups = useMemo(() => (searching ? countries(results) : []), [searching, results])
  const grouped = searching && groups.length > 1

  return (
    <div>
      <StepHeading
        title="Where are you going?"
        subtitle="Choose your destination and we'll take care of the rest."
      />

      <div className="mt-12 max-w-2xl">
        <label htmlFor="destination-search" className="eyebrow text-ink-900/45">
          Search
        </label>
        <div className="group relative mt-4 flex items-center gap-4 border-b border-ink-900/20 pb-4 transition-colors duration-300 focus-within:border-gold-500">
          <Search
            className="size-5 shrink-0 text-ink-900/35 transition-colors duration-300 group-focus-within:text-gold-600"
            strokeWidth={1.5}
          />
          <input
            id="destination-search"
            type="search"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Search for a city or country..."
            className="w-full bg-transparent text-[1.25rem] text-ink-900 outline-none placeholder:text-ink-900/35 md:text-[1.5rem]"
          />
        </div>
      </div>

      <div className="mt-14">
        <div className="flex items-baseline justify-between gap-4">
          <h3 className="eyebrow text-ink-900/45">
            {query.trim() ? 'Results' : 'Popular destinations'}
          </h3>
          <p className="eyebrow text-ink-900/30">
            {results.length} {results.length === 1 ? 'place' : 'places'}
          </p>
        </div>

        {results.length === 0 ? (
          <p className="mt-8 text-[1rem] text-ink-600">
            No destination matches &ldquo;{query}&rdquo;. Try a city or a country
            name, or clear the search to see the popular list.
          </p>
        ) : grouped ? (
          <div className="mt-6 space-y-10">
            {groups.map((group, gi) => (
              <div key={group.countryId}>
                <h4 className="eyebrow mb-4 text-ink-900/35">{group.country}</h4>
                <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
                  {group.destinations.map((destination, i) => (
                    <DestinationCard
                      key={destination.id}
                      destination={destination}
                      selected={destination.id === selectedId}
                      onSelect={onSelect}
                      index={gi * 3 + i}
                    />
                  ))}
                </ul>
              </div>
            ))}
          </div>
        ) : (
          <ul className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
            {results.map((destination, i) => (
              <DestinationCard
                key={destination.id}
                destination={destination}
                selected={destination.id === selectedId}
                onSelect={onSelect}
                index={i}
              />
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

/** One selectable card — shared by the flat "Popular" grid and the grouped/searched view. */
function DestinationCard({
  destination,
  selected,
  onSelect,
  index,
}: {
  destination: Destination
  selected: boolean
  onSelect: (id: string) => void
  /** Staggers this card's entrance. Capped so a long result list doesn't feel slow to appear. */
  index: number
}) {
  return (
    <motion.li
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: Math.min(index, 8) * 0.035, ease: [0.16, 1, 0.3, 1] }}
    >
      <motion.button
        type="button"
        onClick={() => onSelect(destination.id)}
        aria-pressed={selected}
        whileTap={{ scale: 0.985 }}
        transition={{ duration: 0.15 }}
        className={cx(
          'group relative block w-full overflow-hidden rounded-[3px] text-left transition-[box-shadow,transform] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]',
          selected ? 'lift-gold' : 'hover:-translate-y-0.5 hover:lift-light',
        )}
      >
        <div className="plate grain aspect-[5/6] w-full sm:aspect-[4/5]">
          <img
            src={destination.image}
            alt=""
            aria-hidden
            loading="lazy"
            className={cx(
              'size-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]',
              selected
                ? 'scale-[1.04]'
                : 'group-hover:translate-x-1 group-hover:-translate-y-1 group-hover:scale-[1.04]',
            )}
          />
        </div>

        <span
          aria-hidden
          className={cx(
            'pointer-events-none absolute inset-0 z-20 rounded-[3px] border-2 transition-colors duration-300',
            selected ? 'border-gold-400' : 'border-transparent',
          )}
        />

        <span
          className={cx(
            'absolute top-3 right-3 z-20 grid size-7 place-items-center rounded-full transition-all duration-300',
            selected
              ? 'scale-100 bg-gold-400 text-ink-950 opacity-100'
              : 'scale-75 bg-white/10 text-transparent opacity-0',
          )}
        >
          <Check className="size-4" strokeWidth={3} />
        </span>

        <span className="absolute inset-x-0 bottom-0 z-20 block p-4 sm:p-5">
          <span className="eyebrow block text-gold-300">{destination.country}</span>
          <span className="display mt-2 block text-[1.5rem] text-paper-50 sm:text-[1.75rem]">
            {destination.name}
          </span>
          <span className="eyebrow mt-2 block text-haze-400">{destination.coords}</span>
        </span>
      </motion.button>
    </motion.li>
  )
}

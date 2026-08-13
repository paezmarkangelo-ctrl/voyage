import Link from 'next/link'
import { CalendarDays, Users } from 'lucide-react'
import type { Trip } from '@/lib/types'
import { travelStyles } from '@/lib/data/preferences'
import { cx } from '@/lib/format'

export function TripCard({ trip }: { trip: Trip }) {
  const style = travelStyles.find((s) => s.id === trip.style)

  return (
    <Link
      href="/trip"
      className="group block overflow-hidden rounded-[4px] border border-white/10 bg-ink-900/60 transition-[border-color,transform,box-shadow] duration-400 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1 hover:border-gold-400/35 hover:lift-dark"
    >
      <div className="plate grain aspect-[16/10] w-full sm:aspect-[16/9]">
        <img
          src={trip.image}
          alt=""
          aria-hidden
          loading="lazy"
          className="size-full object-cover transition-transform duration-[900ms] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.05]"
        />

        <span
          className={cx(
            'eyebrow absolute top-4 left-4 z-20 rounded-full border px-3 py-1.5',
            trip.status === 'ready'
              ? 'border-gold-400/50 bg-ink-950/60 text-gold-300 backdrop-blur-md'
              : 'border-white/20 bg-ink-950/60 text-haze-300 backdrop-blur-md',
          )}
        >
          {trip.status === 'ready' ? 'Ready' : 'Draft'}
        </span>

        <span className="absolute inset-x-0 bottom-0 z-20 block p-6">
          <span className="eyebrow block text-gold-300">{trip.country}</span>
          <span className="display mt-3 block text-[clamp(1.75rem,3.5vw,2.5rem)] text-paper-50">
            {trip.title}
          </span>
          <span className="mt-3 block text-[0.9375rem] text-haze-300">
            {trip.cities.join(' · ')}
          </span>
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-white/8 px-6 py-5">
        <span className="flex items-center gap-2 text-[0.875rem] text-haze-300">
          <CalendarDays className="size-4 shrink-0 text-haze-500" strokeWidth={1.5} />
          {trip.dateRange}
        </span>
        <span className="font-mono text-[0.8125rem] text-haze-400">{trip.days} days</span>
        <span className="flex items-center gap-2 text-[0.875rem] text-haze-300">
          <Users className="size-4 shrink-0 text-haze-500" strokeWidth={1.5} />
          {trip.travelers}
        </span>
        <span className="ml-auto flex items-center gap-4">
          <span className="eyebrow text-haze-500">{style?.label}</span>
          <span className="font-mono text-[0.875rem] text-gold-300">{trip.budget}</span>
        </span>
      </div>
    </Link>
  )
}

import Link from 'next/link'

const columns = [
  {
    title: 'Plan',
    links: [
      { href: '/plan', label: 'Build a trip' },
      { href: '/trip', label: 'Example itinerary' },
      { href: '/trips', label: 'My trips' },
    ],
  },
  {
    title: 'Explore',
    links: [
      { href: '/#destinations', label: 'Destinations' },
      { href: '/#how-it-works', label: 'How it works' },
      { href: '/#personalization', label: 'Personalization' },
    ],
  },
  {
    title: 'Company',
    links: [
      { href: '/', label: 'About' },
      { href: '/', label: 'Careers' },
      { href: '/', label: 'Contact' },
    ],
  },
]

export function Footer() {
  return (
    <footer className="relative overflow-hidden border-t border-white/8 bg-ink-950 text-paper-100">
      <div className="shell py-16 md:py-20">
        <div className="grid gap-12 md:grid-cols-[1.4fr_repeat(3,1fr)] md:gap-8">
          <div>
            <div className="flex items-center gap-2.5">
              <span aria-hidden className="size-1.5 rounded-full bg-gold-400" />
              <span className="display text-2xl text-paper-50">Voyage</span>
            </div>
            <p className="mt-4 max-w-xs text-[0.9375rem] leading-relaxed text-haze-400">
              Your trip. Your way. Personalized itineraries built around how you
              actually like to travel.
            </p>
          </div>

          {columns.map((col) => (
            <div key={col.title}>
              <h3 className="eyebrow text-gold-500">{col.title}</h3>
              <ul className="mt-5 space-y-3">
                {col.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      className="text-[0.9375rem] text-haze-300 transition-colors duration-200 hover:text-gold-300"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-16 flex flex-col gap-4 border-t border-white/8 pt-8 font-mono text-[0.6875rem] tracking-wider text-haze-500 uppercase sm:flex-row sm:items-center sm:justify-between">
          <span>© {new Date().getFullYear()} Voyage</span>
          <span className="text-haze-500">
            Phase 1 — interface preview · mock data
          </span>
        </div>
      </div>
    </footer>
  )
}

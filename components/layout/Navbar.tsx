'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { AnimatePresence, motion } from 'framer-motion'
import { Menu, X } from 'lucide-react'
import { cx } from '@/lib/format'

const links = [
  { href: '/#destinations', label: 'Explore' },
  { href: '/#how-it-works', label: 'How it works' },
]

/** Routes rendered on the petrol ground. Everything else is on paper. */
const DARK_ROUTES = ['/', '/trip', '/trips']

export function Navbar() {
  const pathname = usePathname()
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)

  const onDark = DARK_ROUTES.includes(pathname)
  const isLanding = pathname === '/'

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => setOpen(false), [pathname])

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [open])

  // On the landing page the bar floats over the hero until you scroll.
  const solid = scrolled || !isLanding

  return (
    <>
      <motion.header
        initial={{ opacity: 0, y: -14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        className={cx(
          'fixed inset-x-0 top-0 z-50 transition-[background-color,border-color,backdrop-filter] duration-500',
          solid
            ? onDark
              ? 'border-b border-white/8 bg-ink-950/80 backdrop-blur-xl'
              : 'border-b border-ink-900/10 bg-paper-50/85 backdrop-blur-xl'
            : 'border-b border-transparent bg-transparent',
        )}
      >
        <nav className="shell flex h-[4.5rem] items-center justify-between gap-6">
          <Link
            href="/"
            className="group flex items-center gap-2.5"
            aria-label="Voyage — home"
          >
            <span
              aria-hidden
              className="size-1.5 rounded-full bg-gold-400 transition-transform duration-300 ease-[cubic-bezier(0.34,1.36,0.64,1)] group-hover:scale-150"
            />
            <span
              className={cx(
                'display text-[1.375rem] leading-none',
                onDark ? 'text-paper-50' : 'text-ink-900',
              )}
            >
              Voyage
            </span>
          </Link>

          <div className="hidden items-center gap-8 md:flex">
            {links.map((link) => (
              <NavLink key={link.href} href={link.href} onDark={onDark}>
                {link.label}
              </NavLink>
            ))}
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/trips"
              className={cx(
                'hidden h-9 items-center rounded-[3px] border px-4 text-[0.8125rem] font-medium transition-colors duration-200 sm:inline-flex',
                onDark
                  ? 'border-white/15 text-paper-100 hover:border-gold-400/60 hover:text-gold-300'
                  : 'border-ink-900/15 text-ink-800 hover:border-gold-600/60 hover:text-gold-700',
              )}
            >
              My Trips
            </Link>

            <button
              type="button"
              aria-label="Account"
              className={cx(
                'grid size-9 place-items-center rounded-full border font-mono text-[0.6875rem] tracking-wider transition-colors duration-200',
                onDark
                  ? 'border-white/15 bg-white/5 text-haze-300 hover:border-gold-400/60 hover:text-gold-300'
                  : 'border-ink-900/15 bg-ink-900/4 text-ink-600 hover:border-gold-600/60 hover:text-gold-700',
              )}
            >
              MP
            </button>

            <button
              type="button"
              onClick={() => setOpen(true)}
              aria-label="Open menu"
              className={cx(
                'grid size-9 place-items-center rounded-[3px] transition-colors duration-200 md:hidden',
                onDark ? 'text-paper-100 hover:text-gold-300' : 'text-ink-800 hover:text-gold-700',
              )}
            >
              <Menu className="size-5" strokeWidth={1.5} />
            </button>
          </div>
        </nav>
      </motion.header>

      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed inset-0 z-60 bg-ink-950 md:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
          >
            <div className="shell flex h-[4.5rem] items-center justify-between">
              <span className="display text-[1.375rem] text-paper-50">Voyage</span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close menu"
                className="grid size-9 place-items-center text-paper-100 hover:text-gold-300"
              >
                <X className="size-5" strokeWidth={1.5} />
              </button>
            </div>

            <nav className="shell mt-6 flex flex-col">
              {[
                { href: '/', label: 'Home' },
                ...links,
                { href: '/plan', label: 'Plan a trip' },
                { href: '/trip', label: 'Example itinerary' },
                { href: '/trips', label: 'My Trips' },
              ].map((link, i) => (
                <motion.div
                  key={link.label}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.05 + i * 0.05, duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                >
                  <Link
                    href={link.href}
                    className="flex items-baseline justify-between border-b border-white/8 py-5 text-paper-50"
                  >
                    <span className="display text-3xl">{link.label}</span>
                    <span className="eyebrow text-haze-500">{String(i + 1).padStart(2, '0')}</span>
                  </Link>
                </motion.div>
              ))}
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}

function NavLink({
  href,
  children,
  onDark,
}: {
  href: string
  children: React.ReactNode
  onDark: boolean
}) {
  return (
    <Link
      href={href}
      className={cx(
        'group relative py-1 text-[0.9375rem] transition-colors duration-200',
        onDark ? 'text-haze-300 hover:text-paper-50' : 'text-ink-600 hover:text-ink-900',
      )}
    >
      {children}
      <span
        aria-hidden
        className="absolute inset-x-0 -bottom-0.5 h-px origin-left scale-x-0 bg-gold-400 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-x-100"
      />
    </Link>
  )
}

import Link from 'next/link'
import { cx } from '@/lib/format'

type Variant = 'primary' | 'ghost' | 'ghostLight' | 'outline' | 'outlineLight'
type Size = 'sm' | 'md' | 'lg'

const base =
  'group relative inline-flex items-center justify-center gap-2.5 rounded-[3px] font-medium ' +
  'transition-[transform,background-color,border-color,color,box-shadow] duration-200 ' +
  'ease-[cubic-bezier(0.16,1,0.3,1)] active:translate-y-px ' +
  'disabled:pointer-events-none disabled:opacity-40'

const variants: Record<Variant, string> = {
  primary:
    'bg-gold-400 text-ink-950 lift-gold hover:bg-gold-300 hover:-translate-y-0.5 ' +
    'active:bg-gold-500',
  ghost:
    'text-paper-50 bg-white/5 border border-white/12 backdrop-blur-md ' +
    'hover:bg-white/10 hover:border-white/25 hover:-translate-y-0.5',
  ghostLight:
    'text-ink-900 bg-ink-900/4 border border-ink-900/12 ' +
    'hover:bg-ink-900/8 hover:border-ink-900/25 hover:-translate-y-0.5',
  outline:
    'text-paper-50 border border-paper-50/25 hover:border-gold-400 hover:text-gold-300',
  outlineLight:
    'text-ink-900 border border-ink-900/20 hover:border-gold-600 hover:text-gold-700',
}

const sizes: Record<Size, string> = {
  sm: 'h-9 px-4 text-[0.8125rem]',
  md: 'h-11 px-5 text-[0.9375rem]',
  lg: 'h-14 px-7 text-base',
}

type CommonProps = {
  variant?: Variant
  size?: Size
  className?: string
  children: React.ReactNode
}

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  children,
  ...rest
}: CommonProps & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      className={cx(base, variants[variant], sizes[size], className)}
      {...rest}
    >
      {children}
    </button>
  )
}

export function ButtonLink({
  variant = 'primary',
  size = 'md',
  className,
  children,
  href,
  ...rest
}: CommonProps & { href: string } & React.ComponentProps<typeof Link>) {
  return (
    <Link
      href={href}
      className={cx(base, variants[variant], sizes[size], className)}
      {...rest}
    >
      {children}
    </Link>
  )
}

/** The arrow that slides on hover. Used inside Button/ButtonLink. */
export function Arrow({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cx(
        'inline-block transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-1',
        className,
      )}
    >
      →
    </span>
  )
}

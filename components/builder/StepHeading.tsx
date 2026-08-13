export function StepHeading({
  title,
  subtitle,
}: {
  title: React.ReactNode
  subtitle?: React.ReactNode
}) {
  return (
    <header className="max-w-2xl">
      <h2 className="display text-[clamp(2rem,5vw,3.5rem)] text-ink-900">{title}</h2>
      {subtitle && (
        <p className="mt-4 text-[1.0625rem] leading-[1.7] text-ink-600">{subtitle}</p>
      )}
    </header>
  )
}

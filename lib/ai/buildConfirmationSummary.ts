import type { Itinerary } from '@/lib/types'
import { getTemplate } from '@/lib/data/activities'
import { formatPeso, formatTime } from '@/lib/format'
import type { ModificationPlan } from './modifyTypes'

/**
 * The confirmation shown after a successful modification — see
 * `docs/DATA-INTEGRITY.md` and the brief's "never fabricate the summary."
 * Every clause is read off the real before/after itinerary and the real
 * `BudgetStatus`; nothing here is model-authored text.
 */
export function buildConfirmationSummary(
  before: Itinerary,
  after: Itinerary,
  plan: ModificationPlan,
  touchedDays: number[],
): string {
  const parts: string[] = []

  if (plan.constraints?.notBeforeClock) {
    parts.push(`Nothing before ${formatTime(plan.constraints.notBeforeClock)} now`)
  }
  if (plan.constraints?.notAfterClock) {
    parts.push(`Wrapping up by ${formatTime(plan.constraints.notAfterClock)} now`)
  }
  if (plan.constraints?.budget !== undefined) {
    const budget = after.budget
    parts.push(
      budget.status === 'within_budget'
        ? `Your budget is now ${formatPeso(plan.constraints.budget)} per person, and the trip still fits`
        : `Your budget is now ${formatPeso(plan.constraints.budget)} per person — still about ${formatPeso(budget.difference)} over`,
    )
  }

  const { added, removed } = diffTemplates(before, after, touchedDays)
  if (added.length > 0) parts.push(`Added ${listify(added)}`)
  if (removed.length > 0) parts.push(`Removed ${listify(removed)}`)

  if (parts.length === 0 && touchedDays.length > 0) {
    parts.push(
      touchedDays.length === 1
        ? `Updated day ${touchedDays[0]}`
        : `Updated days ${listify(touchedDays.map(String))}`,
    )
  }

  const costDelta = after.estimatedCost.perPerson - before.estimatedCost.perPerson
  if (Math.abs(costDelta) >= 50) {
    parts.push(
      `Estimated trip cost is now ${formatPeso(after.estimatedCost.total)} (${formatPeso(after.estimatedCost.perPerson)}/person)`,
    )
  }

  if (parts.length === 0) parts.push('Your itinerary is updated')

  return `${parts.join('. ')}.`
}

function diffTemplates(before: Itinerary, after: Itinerary, touchedDays: number[]) {
  const added: string[] = []
  const removed: string[] = []
  for (const dayNumber of touchedDays) {
    const beforeIds = templateIdsOn(before, dayNumber)
    const afterIds = templateIdsOn(after, dayNumber)
    for (const id of afterIds) if (!beforeIds.has(id)) pushName(added, id)
    for (const id of beforeIds) if (!afterIds.has(id)) pushName(removed, id)
  }
  return { added, removed }
}

function templateIdsOn(itinerary: Itinerary, dayNumber: number): Set<string> {
  const day = itinerary.days.find((d) => d.day === dayNumber)
  return new Set(
    (day?.activities ?? []).filter((a) => !a.fixed && a.templateId).map((a) => a.templateId as string),
  )
}

function pushName(list: string[], id: string) {
  const template = getTemplate(id)
  if (template) list.push(template.name)
}

function listify(items: string[]): string {
  if (items.length === 1) return items[0]
  if (items.length === 2) return `${items[0]} and ${items[1]}`
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`
}

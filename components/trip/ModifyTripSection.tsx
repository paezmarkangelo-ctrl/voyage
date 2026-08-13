'use client'

import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle, Check, Send, Undo2, Wand2 } from 'lucide-react'
import type { Itinerary } from '@/lib/types'
import { PreferenceChip } from '@/components/ui/PreferenceChip'
import { formatPeso, cx } from '@/lib/format'
import { BUDGET_MIN, BUDGET_STEP } from '@/lib/data/preferences'
import type { ModifyMessage } from './useTripState'

const MAX_INSTRUCTION_LENGTH = 300
const STAGES = ['Reading your request', 'Checking your itinerary', 'Finding alternatives', 'Updating your days']
const BEAT = 320

type Props = {
  itinerary: Itinerary
  modifying: boolean
  modifyMessage: ModifyMessage | null
  canUndo: boolean
  onApply: (instruction: string) => void
  onUndo: () => void
}

/**
 * Phase 4's "talk to your itinerary" surface — see `docs/DATA-INTEGRITY.md`
 * and `lib/ai/modifyItinerary.ts`. Deliberately not a chat: one instruction
 * in, one grounded confirmation (or honest refusal) out, and the current trip
 * only ever changes after the server has fully validated the result. Rendered
 * once inside `SidebarBody`, so it gets the desktop rail and the mobile sheet
 * for free rather than needing its own responsive treatment.
 */
export function ModifyTripSection({ itinerary, modifying, modifyMessage, canUndo, onApply, onUndo }: Props) {
  const [value, setValue] = useState('')

  const suggestions = buildSuggestions(itinerary)

  const submit = (instruction: string) => {
    const trimmed = instruction.trim()
    if (!trimmed || modifying) return
    onApply(trimmed)
    setValue('')
  }

  return (
    <div className="mt-8 border-t border-white/10 pt-7">
      <div className="flex items-center gap-2.5">
        <Wand2 className="size-4 text-gold-400" strokeWidth={1.6} />
        <h3 className="eyebrow text-haze-500">Change your trip</h3>
      </div>
      <p className="mt-2.5 text-[0.8125rem] leading-relaxed text-haze-400">
        Make changes using natural language — Voyage edits the plan, not just the words.
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        {suggestions.map((s, i) => (
          <motion.div
            key={s}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.05 * i, ease: [0.16, 1, 0.3, 1] }}
          >
            <PreferenceChip
              label={s}
              size="sm"
              onClick={() => submit(s)}
              className={modifying ? 'pointer-events-none opacity-50' : undefined}
            />
          </motion.div>
        ))}
      </div>

      <form
        className="mt-4"
        onSubmit={(e) => {
          e.preventDefault()
          submit(value)
        }}
      >
        <textarea
          value={value}
          onChange={(e) => setValue(e.target.value.slice(0, MAX_INSTRUCTION_LENGTH))}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              submit(value)
            }
          }}
          disabled={modifying}
          rows={2}
          placeholder="Tell Voyage what you'd like to change…"
          className="w-full resize-none rounded-[3px] border border-white/12 bg-white/5 px-4 py-3 text-[0.875rem] text-paper-100 placeholder-haze-500 outline-none transition-colors duration-200 focus-visible:border-gold-400/60 disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={modifying || !value.trim()}
          className="mt-2.5 flex h-11 w-full items-center justify-center gap-2.5 rounded-[3px] border border-gold-400/40 bg-gold-400/10 text-[0.9375rem] text-gold-200 transition-colors duration-200 hover:border-gold-400/70 hover:bg-gold-400/16 disabled:pointer-events-none disabled:opacity-40"
        >
          <Send className={cx('size-4', modifying && 'animate-pulse')} strokeWidth={1.6} />
          {modifying ? 'Adjusting your trip…' : 'Apply change'}
        </button>
      </form>

      <AnimatePresence mode="wait" initial={false}>
        {modifying && <LoadingChecklist key="loading" />}
        {!modifying && modifyMessage?.tone === 'success' && (
          <ResultNote key="success" tone="success" text={modifyMessage.text}>
            {canUndo && (
              <button
                type="button"
                onClick={onUndo}
                className="group mt-2.5 inline-flex items-center gap-1.5 text-[0.8125rem] text-gold-300 transition-colors duration-200 hover:text-gold-200"
              >
                <Undo2 className="size-3.5 transition-transform duration-300 group-hover:-rotate-45" strokeWidth={1.8} />
                Undo this change
              </button>
            )}
          </ResultNote>
        )}
        {!modifying && modifyMessage?.tone === 'error' && (
          <ResultNote key="error" tone="error" text={modifyMessage.text} />
        )}
      </AnimatePresence>
    </div>
  )
}

function LoadingChecklist() {
  const [stage, setStage] = useState(0)

  useEffect(() => {
    const timers = STAGES.slice(0, -1).map((_, i) => setTimeout(() => setStage(i + 1), BEAT * (i + 1)))
    return () => timers.forEach(clearTimeout)
  }, [])

  return (
    <motion.ol
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: 'auto', opacity: 1 }}
      exit={{ height: 0, opacity: 0 }}
      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
      className="mt-5 overflow-hidden"
      aria-live="polite"
    >
      {STAGES.map((label, i) => {
        const done = stage > i
        const active = !done && i === stage
        return (
          <li key={label} className="relative flex items-center gap-3 pb-3.5 last:pb-0">
            {i < STAGES.length - 1 && (
              <span
                aria-hidden
                className="rail-line absolute top-5 bottom-0 left-[0.34375rem] w-px text-haze-500/60"
              />
            )}
            <span
              className={cx(
                'relative z-10 grid size-2.75 shrink-0 place-items-center rounded-full border transition-colors duration-300',
                done
                  ? 'border-gold-400 bg-gold-400'
                  : active
                    ? 'animate-pulse border-gold-400/70 bg-transparent'
                    : 'border-haze-500/60 bg-ink-950',
              )}
            >
              {done && <Check className="size-1.5 text-ink-950" strokeWidth={4} />}
            </span>
            <span
              className={cx(
                'text-[0.8125rem] transition-colors duration-300',
                done ? 'text-paper-100' : active ? 'text-paper-100' : 'text-haze-500',
              )}
            >
              {label}
            </span>
          </li>
        )
      })}
    </motion.ol>
  )
}

function ResultNote({
  tone,
  text,
  children,
}: {
  tone: 'success' | 'error'
  text: string
  children?: React.ReactNode
}) {
  return (
    <motion.div
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: 'auto', opacity: 1 }}
      exit={{ height: 0, opacity: 0 }}
      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
      className="mt-5 overflow-hidden"
    >
      <div
        className={cx(
          'rounded-[3px] border px-4 py-3.5',
          tone === 'success' ? 'border-gold-400/30 bg-gold-400/8' : 'border-white/12 bg-white/5',
        )}
      >
        <p className="flex items-start gap-2.5 text-[0.8125rem] leading-relaxed text-haze-200">
          {tone === 'success' ? (
            <Check className="mt-0.5 size-3.5 shrink-0 text-gold-300" strokeWidth={2} />
          ) : (
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-gold-400" strokeWidth={1.8} />
          )}
          <span>{text}</span>
        </p>
        {children}
      </div>
    </motion.div>
  )
}

/**
 * Generic across any destination or trip length — every number here is read
 * off the real itinerary, never a hardcoded example.
 */
function buildSuggestions(itinerary: Itinerary): string[] {
  const out: string[] = []
  const days = itinerary.days.length

  if (days >= 2) {
    const day = Math.min(3, days)
    out.push(`Make Day ${day} more relaxed`)
  }
  out.push('Add more food experiences')
  out.push('Remove the most expensive activity')
  out.push("I don't want anything before 10 AM")

  const lowerBudget = Math.floor((itinerary.request.budget * 0.9) / BUDGET_STEP) * BUDGET_STEP
  if (lowerBudget >= BUDGET_MIN && lowerBudget < itinerary.request.budget) {
    out.push(`Keep this trip under ${formatPeso(lowerBudget)}`)
  }
  if (days >= 2) {
    out.push(`Make the last day less busy`)
  }

  return out.slice(0, 6)
}

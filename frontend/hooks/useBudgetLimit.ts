import { useCallback, useEffect, useRef, useState } from 'react'
import { Alert } from 'react-native'
import { useBudgets } from '@/hooks/useBudgets'
import { monthKey, stepBudget, type ResolvedBudget } from '@/lib/budgets/budgetMath'
import type { YearMonth } from '@/lib/transactions/filterByMonth'
import { haptics } from '@/lib/ui/haptics'

/** How long after the last tap a stepped limit is saved, so a run of taps is one write. */
const SAVE_DELAY_MS = 600

/**
 * A budget's limit, raised and lowered in place. The new amount shows at once and is saved when the
 * tapping stops, or on the way out; its alert stays as it was. One that can't be saved goes back to
 * what's in force and says so.
 */
export function useBudgetLimit(budget: ResolvedBudget, month: YearMonth) {
  const { set } = useBudgets()
  const [draft, setDraft] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const isMounted = useRef(true)
  const unsaved = useRef<number | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  // Saves go one after another, so an earlier amount can never land over a later one.
  const lastSave = useRef<Promise<void>>(Promise.resolve())

  /** Saves what's been stepped to, now, and waits for it. */
  const flush = useCallback((): Promise<void> => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    const amount = unsaved.current
    if (amount === null) return lastSave.current
    unsaved.current = null
    const save = async () => {
      try {
        await set({
          categoryId: budget.categoryId,
          effectiveMonth: monthKey(month),
          amount: String(amount),
          alertThreshold: budget.alertThreshold,
        })
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Could not save this budget. Try again.'
        // Saved on the way out, there's no page left to say it on.
        if (isMounted.current) setError(message)
        else Alert.alert('Budget not saved', message)
      }
      // Kept while there's a newer amount on its way.
      if (unsaved.current === null) setDraft(null)
    }
    lastSave.current = lastSave.current.then(save)
    return lastSave.current
  }, [set, budget.categoryId, budget.alertThreshold, month])

  // The latest flush, for the timer and for leaving: closing the page mid-tap must still save.
  const latestFlush = useRef(flush)
  useEffect(() => {
    latestFlush.current = flush
  }, [flush])
  useEffect(() => {
    isMounted.current = true
    return () => {
      isMounted.current = false
      void latestFlush.current()
    }
  }, [])

  const amount = draft ?? budget.amount
  const step = (direction: 1 | -1) => {
    const next = stepBudget(unsaved.current ?? amount, direction)
    // Zero is no budget, which is the editor's Remove.
    if (next <= 0) return
    haptics.select()
    setError(null)
    setDraft(next)
    unsaved.current = next
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => void latestFlush.current(), SAVE_DELAY_MS)
  }

  return { amount, step, canLower: stepBudget(amount, -1) > 0, flush, error, dismissError: () => setError(null) }
}

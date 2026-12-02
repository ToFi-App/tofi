import { useCallback, useSyncExternalStore } from 'react'
import { useIsFocused } from 'expo-router'
import { currentMonth, type YearMonth } from '@/lib/transactions/filterByMonth'

let selected: YearMonth = currentMonth()
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function setSelectedMonth(month: YearMonth) {
  if (month.year === selected.year && month.month === selected.month) return
  selected = month
  for (const listener of listeners) listener()
}

/**
 * The month Home and the Calendar tab are viewing, starting on the current month. One month for
 * both, so stepping to October on one finds October on the other. It stays where it was put:
 * leaving for another tab, or for a screen pushed over this one, and coming back finds the same
 * month — the month is what the user chose to look at, and snapping it back undid that every time.
 *
 * Only a screen on view follows the month as it changes. The tabs stay mounted, so without this a
 * swipe through the Calendar's months redrew all of Home behind it — its tiles, budgets and charts —
 * on every step, in the same moment the Calendar was drawing the month it swiped to. A hidden screen
 * catches up when it comes back into view (the store is read again on that render, and on
 * re-subscribing), so what it shows is never stale by the time it can be seen.
 */
export function useSelectedMonth() {
  const isFocused = useIsFocused()
  const subscribeWhileFocused = useCallback(
    (listener: () => void) => (isFocused ? subscribe(listener) : () => {}),
    [isFocused],
  )
  const month = useSyncExternalStore(subscribeWhileFocused, () => selected)
  return [month, setSelectedMonth] as const
}

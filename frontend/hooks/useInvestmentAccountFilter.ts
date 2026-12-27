import { useSyncExternalStore } from 'react'

let selected: string | null = null
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/**
 * Which investment account the Investments page shows, or null for all of them. Set by Accounts right
 * before it opens the page, and by the page's own account filter.
 */
export function setInvestmentAccountFilter(accountId: string | null) {
  if (accountId === selected) return
  selected = accountId
  for (const listener of listeners) listener()
}

export function useInvestmentAccountFilter() {
  const accountId = useSyncExternalStore(subscribe, () => selected)
  return [accountId, setInvestmentAccountFilter] as const
}

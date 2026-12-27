import { useMemo, useState } from 'react'
import { api } from '@/lib/api/client'
import { useSubscriptionModel } from '@/lib/featureFlags/subscriptionModel'
import {
  clearInvestmentBackfilledThrough,
  confirmInvestmentHistory,
  getCachedInvestmentTransactions,
  getInvestmentBackfilledThrough,
  getInvestmentFailedAttempts,
  isInvestmentHistoryConfirmed,
  setCachedInvestmentTransactions,
  setInvestmentBackfilledThrough,
  setInvestmentFailedAttempts,
} from '@/lib/storage/mmkv'
import { mergeInvestmentTransactions, resolveItemOutcome, selectFetchWindow } from '@/lib/investments/window'
import { isNewConnection, isPassingFailure, RECHECK_MS } from '@/lib/investments/availability'
import type { InvestmentTransaction, InvestmentTransactionItemError } from '@/types/domain'

/** How far an item's history is loaded. With the flag on, only as far as was confirmed (see mmkv.ts). */
function loadedThrough(itemId: string, isFlagOn: boolean): string | undefined {
  return isFlagOn && !isInvestmentHistoryConfirmed(itemId) ? undefined : getInvestmentBackfilledThrough(itemId)
}

/**
 * Investment transactions for every linked item, read through MMKV.
 *
 * /investments/transactions/get has no cursor, so this is a date-window fetch rather than a
 * delta: the widest window any item needs is requested once, and each item's rows are merged
 * into its own cache entry by id. The merge is idempotent, so a re-fetch of an overlapping
 * window costs bytes and nothing else.
 *
 * `brokerageConnectedAt` says when each item with an investment account was connected. One connected
 * minutes ago is asked about again until its history arrives, since Plaid loads it after linking.
 * Only with the subscription-model flag on; off, the first answer is taken as the whole history.
 */
export function useInvestmentTransactions(
  itemIds: string[],
  brokerageConnectedAt: Map<string, string | null>,
): {
  transactions: InvestmentTransaction[]
  itemErrors: InvestmentTransactionItemError[]
} {
  const isFlagOn = useSubscriptionModel()
  // Bumped after the MMKV writes land, so the cached-rows memo below re-reads the cache. MMKV
  // writes are a side effect outside React state — same pattern as syncCompletedAt in
  // useTransactionFeed.
  const [fetchCompletedAt, setFetchCompletedAt] = useState(0)

  // One range covers every item: the widest any item needs (selectFetchWindow also narrows an
  // item that has never backfilled and keeps failing, so a permanently-unsupported item can't
  // drag every other item's request back up to 24 months forever — see that function's
  // comment). An item that only needed the 30-day overlap simply re-receives rows it already
  // has, which the merge dedupes.
  //
  // Deliberately NOT keyed on fetchCompletedAt. onSuccess advances backfilledThrough and bumps
  // fetchCompletedAt; if this memo also depended on fetchCompletedAt, that bump would recompute
  // the range on the very fetch that just landed — on a cold start that means a full 24-month
  // range fires, backfilledThrough gets set to today, and the recomputed range immediately
  // narrows to 30 days, which is a different query key and fires a second, wasted fetch.
  // Computing the range once per mount (or when the set of linked items changes) avoids that:
  // within a session the range is fixed, and the next app open re-derives it fresh from the
  // backfilledThrough (and failed-attempt) values this session's fetch just persisted.
  //
  // `today` is captured once here and never refreshed for the life of the mount, so an app left
  // open across midnight keeps requesting yesterday's date as `endDate`. That's a stale-by-one-
  // day request, not a correctness bug: the 30-day overlap on the next mount re-covers it, the
  // same way any dropped day would be.
  const fetchRange = useMemo(() => {
    const today = new Date()
    const items = itemIds.map((itemId) => ({
      backfilledThrough: loadedThrough(itemId, isFlagOn),
      failedAttempts: getInvestmentFailedAttempts(itemId),
    }))
    return selectFetchWindow(items, today)
  }, [itemIds, isFlagOn])

  const query = api.investments.transactions.useQuery(fetchRange ?? { startDate: '', endDate: '' }, {
    enabled: fetchRange !== null,
    // The feed's own sync is the refresh trigger; this must not refetch 24 months on every
    // remount. Cached rows in MMKV cover the gap between fetches.
    staleTime: 5 * 60 * 1000,
    refetchInterval: (result) => {
      if (!isFlagOn) return false
      const now = Date.now()
      const isWaiting = itemIds.some((itemId) => {
        if (!isNewConnection(brokerageConnectedAt.get(itemId), now) || loadedThrough(itemId, isFlagOn)) return false
        const itemError = result?.itemErrors.find((e) => e.itemId === itemId)
        return !itemError || isPassingFailure(itemError.errorCode, true)
      })
      return isWaiting ? RECHECK_MS : false
    },
    onSuccess: (result) => {
      if (!fetchRange) return
      const failed = new Set(result.itemErrors.map((e) => e.itemId))
      // No decision logic here on purpose: resolveItemOutcome (lib/investments/window.ts) is
      // the single, tested place that decides what a failed vs. successful, narrowed vs.
      // sufficient fetch should do to this item's cache, marker and failure count. This loop
      // only gathers that item's pre-fetch state, asks resolveItemOutcome what to do, and
      // performs exactly the three writes it dictates — so a wrong decision (e.g. stamping
      // backfilledThrough from a narrowed success) can't be reintroduced here without also
      // breaking resolveItemOutcome's own tests.
      for (const itemId of itemIds) {
        const rows = result.byItem[itemId] ?? []
        const cached = getCachedInvestmentTransactions(itemId)
        const merged = mergeInvestmentTransactions(cached, rows)
        const outcome = resolveItemOutcome({
          failed: failed.has(itemId),
          backfilledThrough: loadedThrough(itemId, isFlagOn),
          failedAttempts: getInvestmentFailedAttempts(itemId),
          fetchRange,
          returnedRows: rows.length,
          cachedRows: cached.length,
          arriving: isFlagOn
            ? {
                // Newest first, so the last is the oldest.
                oldestRow: merged[merged.length - 1]?.date,
                isNewConnection: isNewConnection(brokerageConnectedAt.get(itemId), Date.now()),
              }
            : undefined,
        })
        setInvestmentFailedAttempts(itemId, outcome.nextFailedAttempts)
        if (outcome.cacheRows) {
          setCachedInvestmentTransactions(itemId, merged)
        }
        if (outcome.advanceMarker) {
          setInvestmentBackfilledThrough(itemId, fetchRange.endDate)
          if (isFlagOn) confirmInvestmentHistory(itemId)
        }
        if (outcome.clearMarker) {
          clearInvestmentBackfilledThrough(itemId)
        }
      }
      setFetchCompletedAt(Date.now())
    },
  })

  const transactions = useMemo(
    () => itemIds.flatMap((itemId) => getCachedInvestmentTransactions(itemId)),
    // Re-derive whenever a fetch completes, since MMKV writes happen as a side effect of the
    // query's onSuccess rather than through React state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [itemIds, fetchCompletedAt],
  )

  // No isLoading: investment rows are read from MMKV and render as soon as they exist, so no
  // caller has a spinner to gate on it — the feed's own loading state covers the screen.
  return { transactions, itemErrors: query.data?.itemErrors ?? [] }
}

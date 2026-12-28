import { useMemo } from 'react'
import { useNetWorthTrendInputs } from '@/hooks/useNetWorthTrendInputs'
import { computeFullTrend, overlayAccountHistories, type TrendPoint } from '@/lib/accounts/netWorthHistory'
import type { FeedItem } from '@/lib/transactions/resolveFeed'
import type { Account } from '@/types/domain'

const NO_OVERLAYS = new Map<string, Array<{ date: string; value: number }>>()

/**
 * Net worth's whole history, a point a day, once: zooming the chart only slices it, so a pinch never re-walks
 * the ledger. Investment accounts take their rebuilt daily values (useInvestmentHistories) where there are any,
 * since the walk can't see the market (overlayAccountHistories).
 */
export function useNetWorthHistory(
  accounts: Account[],
  feed: FeedItem[],
  investmentHistories: Map<string, Array<{ date: string; value: number }>> = NO_OVERLAYS,
): TrendPoint[] {
  const { linkedAccountIds, anchors, expectedSign } = useNetWorthTrendInputs(accounts, feed)
  return useMemo(
    () =>
      overlayAccountHistories(computeFullTrend(anchors, feed, linkedAccountIds, 'day', new Date(), { expectedSign }), investmentHistories),
    [anchors, feed, linkedAccountIds, expectedSign, investmentHistories],
  )
}

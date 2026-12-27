import { useMemo } from 'react'
import { useNetWorthTrendInputs } from '@/hooks/useNetWorthTrendInputs'
import { useTrendViewport } from '@/hooks/useTrendViewport'
import {
  computeFullTrend,
  overlayAccountHistories,
  trendNetWorth,
  type Granularity,
  type TrendRange,
} from '@/lib/accounts/netWorthHistory'
import { dayOf, viewportBuckets, visiblePoints } from '@/lib/accounts/trendViewport'
import type { InvestmentHistoryState } from '@/hooks/useInvestmentHistory'
import type { FeedItem } from '@/lib/transactions/resolveFeed'
import type { Account } from '@/types/domain'

// Every range draws one point per day — a year is 365 of them, never "Week of …" buckets.
const GRANULARITY: Granularity = 'day'
const DEFAULT_RANGE: TrendRange = '1M'

/**
 * A balance's history as a zoomable chart: net worth, or with `only`, one account's (its id, or
 * CASH_ON_HAND_KEY). Investment accounts take their rebuilt daily values (useInvestmentHistories) in
 * place of the walk's, which can't see the market.
 *
 * Holds the chart's window and the point being read, so the headline can sit apart from the chart
 * (BalanceTrendChart) and still follow it.
 */
export function useBalanceTrend({
  accounts,
  feed,
  investmentHistories,
  only,
  isDebt = false,
}: {
  accounts: Account[]
  feed: FeedItem[]
  investmentHistories: Map<string, InvestmentHistoryState>
  only?: string
  /** Read as what's owed, a positive figure, where less is better. */
  isDebt?: boolean
}) {
  const { linkedAccountIds, anchors, expectedSign } = useNetWorthTrendInputs(accounts, feed)
  // The whole history, day by day, once. Zooming only slices it, so a pinch never re-walks the ledger.
  const history = useMemo(() => {
    const rebuilt = new Map<string, Array<{ date: string; value: number }>>()
    for (const [accountId, state] of investmentHistories) {
      if (state.history && (only === undefined || only === accountId)) rebuilt.set(accountId, state.history.points)
    }
    const full = overlayAccountHistories(
      computeFullTrend(anchors, feed, linkedAccountIds, GRANULARITY, new Date(), { expectedSign }),
      rebuilt,
    )
    if (only === undefined) return full
    if (!anchors.has(only)) return []
    const pick = (balances: Map<string, number>) => new Map([[only, balances.get(only) ?? 0]])
    return full.map((p) => ({ ...p, balances: pick(p.balances), startBalances: pick(p.startBalances) }))
  }, [anchors, feed, linkedAccountIds, expectedSign, investmentHistories, only])

  const today = new Date()
  const todayDay = dayOf(`${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`)
  const viewportState = useTrendViewport({
    earliestDay: history[0] ? dayOf(history[0].start) : todayDay,
    todayDay,
    yearStartDay: dayOf(`${today.getFullYear()}-01-01`),
    defaultRange: DEFAULT_RANGE,
  })
  const { viewport, selectedIndex } = viewportState
  const slots = useMemo(() => visiblePoints(history, GRANULARITY, viewport), [history, viewport])
  // Every bucket in the window, including any past today.
  const buckets = useMemo(() => viewportBuckets(viewport, GRANULARITY), [viewport])
  const sign = isDebt ? -1 : 1
  const points = useMemo(
    () => trendNetWorth(slots).map((p) => ({ value: p.netWorth * sign, change: p.change * sign })),
    [slots, sign],
  )

  // Where the window opens: what the change, and the line's colour, measure from.
  const baseline = points.length > 0 ? points[0].value - points[0].change : 0
  const readIndex = selectedIndex != null && selectedIndex < points.length ? selectedIndex : points.length - 1
  const reading = points[readIndex]
  const amount = reading ? Math.round((reading.value - baseline) * 100) / 100 : 0
  const windowChange = (points[points.length - 1]?.value ?? 0) - baseline

  return {
    ...viewportState,
    granularity: GRANULARITY,
    points,
    slots,
    buckets,
    baseline,
    isGood: windowChange * sign >= 0,
    /** The figure in view: null until there's history, else today's or the point being read. */
    value: reading?.value ?? null,
    /** The change since the window opened. No percentage when it opened at or below zero, where one has no base. */
    change: reading ? { amount, pct: baseline > 0 ? amount / baseline : null, isGood: amount * sign >= 0 } : null,
  }
}

export type BalanceTrend = ReturnType<typeof useBalanceTrend>

import { useMemo } from 'react'
import { useTransactionFeed } from '@/hooks/useTransactionFeed'
import { useTransactionGroups } from '@/hooks/useTransactionGroups'
import { useInvestmentPortfolio } from '@/hooks/useInvestmentPortfolio'
import { useNetWorthTrendInputs } from '@/hooks/useNetWorthTrendInputs'
import { computeFullTrend, overlayAccountHistories, trendNetWorth } from '@/lib/accounts/netWorthHistory'
import { holdingSymbol } from '@/lib/investments/accountHistory'
import { summarizeGroup } from '@/lib/groups/groups'
import { computeYearWrap, wrapYear, type YearWrapData } from '@/lib/yearWrap/computeYearWrap'
import { bestInvestments, netWorthChange, type WrapInvestment } from '@/lib/yearWrap/investments'
import { pickPersonality, type Personality } from '@/lib/yearWrap/personality'
import type { DailyClose, Holding, Split, TransactionGroup } from '@/types/domain'

export interface WrapTrip {
  group: TransactionGroup
  spent: number
  transactions: number
  /** The month the group's first transaction of the year fell in, 0–11. */
  month: number
}

export interface YearWrap extends YearWrapData {
  trips: WrapTrip[]
  tripsSpent: number
  netWorth: ReturnType<typeof netWorthChange>
  investments: WrapInvestment[]
  personality: Personality
}

/**
 * Everything the year-end recap shows, from data the app already holds: the cached feed, the
 * groups, and the accounts and investment prices the Net Worth tab uses. Worked out once, when the
 * story opens; nothing is fetched for it and nothing leaves the phone.
 */
export function useYearWrap(today: Date = new Date()): YearWrap | null {
  const { feed, categoryById, isLoading } = useTransactionFeed()
  const groups = useTransactionGroups()
  const { liveAccounts, holdingsByAccount, histories } = useInvestmentPortfolio()
  const { linkedAccountIds, anchors, expectedSign } = useNetWorthTrendInputs(liveAccounts ?? [], feed)
  const year = wrapYear(today)
  const todayKey = today.toDateString()

  const base = useMemo(
    () => (isLoading ? null : computeYearWrap({ feed, categoryById, year, today })),
    // `today` is compared by day, so a re-render doesn't redo a year's worth of maths.
    [feed, categoryById, year, isLoading, todayKey],
  )

  const trips = useMemo(() => {
    const prefix = String(year)
    return groups.groups
      .map((group): WrapTrip | null => {
        const items = summarizeGroup(group, groups.groupIdByItem, groups.feedById).items.filter((i) => i.date.startsWith(prefix))
        // Counted the way the group's own page counts it: what went out, by the charges' amounts.
        const spent = items.reduce((sum, i) => sum + (i.amount > 0 ? i.amount : 0), 0)
        if (spent <= 0) return null
        const first = items.reduce((min, i) => (i.date < min ? i.date : min), items[0].date)
        return { group, spent: Math.round(spent * 100) / 100, transactions: items.length, month: Number(first.slice(5, 7)) - 1 }
      })
      .filter((t): t is WrapTrip => t !== null)
      .sort((a, b) => b.spent - a.spent)
  }, [groups.groups, groups.groupIdByItem, groups.feedById, year])

  const netWorth = useMemo(() => {
    if (linkedAccountIds.size === 0) return null
    const overlays = new Map<string, Array<{ date: string; value: number }>>()
    for (const [accountId, state] of histories) if (state.history) overlays.set(accountId, state.history.points)
    const points = overlayAccountHistories(computeFullTrend(anchors, feed, linkedAccountIds, 'week', today, { expectedSign }), overlays)
    const totals = trendNetWorth(points)
    return netWorthChange(points.map((p, i) => ({ start: p.start, netWorth: totals[i].netWorth })), year)
  }, [anchors, feed, linkedAccountIds, expectedSign, histories, year, todayKey])

  const investments = useMemo(() => {
    const held: { symbol: string; holding: Holding }[] = []
    const closesBySymbol = new Map<string, DailyClose[]>()
    const splits: Split[] = []
    for (const [accountId, accountHoldings] of holdingsByAccount) {
      const inputs = histories.get(accountId)?.inputs
      if (inputs) splits.push(...inputs.splits)
      for (const holding of accountHoldings) {
        const symbol = holdingSymbol(holding)
        if (!symbol) continue
        held.push({ symbol, holding })
        const closes = inputs?.closes[symbol]
        if (closes && !closesBySymbol.has(symbol)) closesBySymbol.set(symbol, closes)
      }
    }
    return bestInvestments({ holdings: held, closesBySymbol, splits, year })
  }, [holdingsByAccount, histories, year])

  return useMemo(() => {
    if (!base) return null
    const travel = base.categories.find((c) => c.name === 'Travel')
    const personality = pickPersonality({
      topCategoryName: base.topCategory?.name ?? null,
      topCategoryShare: base.topCategory?.share ?? 0,
      coffeeVisits: base.coffeeVisits,
      weekendShare: base.weekendShare,
      keptShare: base.keptShare,
      trips: trips.length,
      travelShare: travel?.share ?? 0,
      purchases: base.purchases,
    })
    return {
      ...base,
      trips,
      tripsSpent: Math.round(trips.reduce((sum, t) => sum + t.spent, 0) * 100) / 100,
      netWorth,
      investments,
      personality,
    }
  }, [base, trips, netWorth, investments])
}

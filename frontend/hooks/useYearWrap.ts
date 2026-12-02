import { useMemo } from 'react'
import { useTransactionFeed } from '@/hooks/useTransactionFeed'
import { useTransactionGroups } from '@/hooks/useTransactionGroups'
import { useInvestmentPortfolio } from '@/hooks/useInvestmentPortfolio'
import { useAccountMarks, type AccountMark } from '@/hooks/useAccountMarks'
import { useNetWorthTrendInputs } from '@/hooks/useNetWorthTrendInputs'
import { computeFullTrend, overlayAccountHistories, trendNetWorth } from '@/lib/accounts/netWorthHistory'
import { summarizeGroup } from '@/lib/groups/groups'
import { computeYearWrap, wrapYear, type YearWrapData } from '@/lib/yearWrap/computeYearWrap'
import { bestInvestments, netWorthChange, type WrapInvestment, type WrapInvestmentAccount } from '@/lib/yearWrap/investments'
import { pickPersonality, type Personality } from '@/lib/yearWrap/personality'
import type { TransactionGroup } from '@/types/domain'

export interface WrapTrip {
  group: TransactionGroup
  spent: number
  transactions: number
  /** The month the group's first transaction of the year fell in, 0–11. */
  month: number
}

/** A card (or account) the year's spending went on, with what's needed to draw it. */
export interface WrapCard {
  accountId: string
  /** The account's own name ("Discover it Cash Back"), or its bank's when it has none. */
  name: string
  institutionName: string | null
  mask: string | null
  mark: AccountMark | null
  amount: number
  purchases: number
  share: number
}

export interface YearWrap extends YearWrapData {
  /** Up to three cards, most spent on first; empty when no purchase can be tied to an account. */
  cards: WrapCard[]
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
  const accountMarks = useAccountMarks()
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
    // Each account with its own trades: read against another account's, a holding's January shares
    // would come out wrong. One whose institution didn't serve its trades can't be measured this way.
    const accounts: WrapInvestmentAccount[] = []
    let historyToday: string | null = null
    for (const [accountId, holdings] of holdingsByAccount) {
      const state = histories.get(accountId)
      if (!state?.inputs || state.tradesUnavailable) continue
      historyToday = state.today
      accounts.push({ holdings, ...state.inputs })
    }
    return historyToday ? bestInvestments({ accounts, year, today: historyToday }) : []
  }, [holdingsByAccount, histories, year])

  const cards = useMemo(() => {
    if (!base) return []
    const byId = new Map((liveAccounts ?? []).map((a) => [a.account_id, a]))
    return base.accounts
      .map((a): WrapCard | null => {
        const account = byId.get(a.accountId)
        if (!account) return null
        return {
          accountId: a.accountId,
          name: account.name || account.institutionName || 'Card',
          institutionName: account.institutionName || null,
          mask: account.mask ?? null,
          mark: accountMarks.get(a.accountId) ?? null,
          amount: a.amount,
          purchases: a.purchases,
          share: a.share,
        }
      })
      .filter((c): c is WrapCard => c !== null)
      .slice(0, 3)
  }, [base, liveAccounts, accountMarks])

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
      cards,
      trips,
      tripsSpent: Math.round(trips.reduce((sum, t) => sum + t.spent, 0) * 100) / 100,
      netWorth,
      investments,
      personality,
    }
  }, [base, cards, trips, netWorth, investments])
}

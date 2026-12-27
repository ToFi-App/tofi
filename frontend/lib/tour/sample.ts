import { createSampleData } from '@/lib/sampleData'
import { SAMPLE_NOW, SAMPLE_TODAY } from '@/lib/sampleData/today'
import { BROKERAGE, ROTH, demoId } from '@/lib/sampleData/ids'
import { addDays, dayIn, isWeekend } from '@/lib/sampleData/dates'
import { effectiveGroupIdByItemId } from '@/lib/groups/groups'
import { buildAccountHistory, type AccountPoint } from '@/lib/investments/accountHistory'
import { combineHistoryPoints, mergeHoldings } from '@/lib/investments/portfolio'
import { applyTransfers, mergeFeed, type FeedItem } from '@/lib/transactions/resolveFeed'
import { applyInvestmentTradeLabels, applySweepExclusion } from '@/lib/transactions/sweepExclusion'
import { filterByMonth, type YearMonth } from '@/lib/transactions/filterByMonth'
import type { Account, Category, InvestmentActivity, Transfer } from '@/types/domain'

export const TOUR_MONTH: YearMonth = { year: SAMPLE_NOW.year, month: SAMPLE_NOW.month }
export const TOUR_TODAY = SAMPLE_TODAY
/** The investment accounts, in the order the tour adds them. */
export const TOUR_ACCOUNTS = [BROKERAGE, ROTH]
const TRIP = demoId(7, 1)
/** The position whose trades the tour shows. */
const TRADED = 'NVLT'
const HISTORY_DAYS = 730

/** Every row, resolved the way the app resolves a real account's, with only `transfers` linked. */
function feedWith(data: ReturnType<typeof createSampleData>, transfers: Transfer[]): FeedItem[] {
  const merged = mergeFeed(
    data.transactions,
    data.manualTransactions,
    [],
    data.vendorMappings,
    data.plaidCategoryMappings,
    data.accounts,
    data.investments.contributions,
  )
  return applySweepExclusion(applyInvestmentTradeLabels(applyTransfers(merged, transfers)))
}

/** Weekday trades for the chart, in the shape the brokerage sends them. */
function tradesOf(data: ReturnType<typeof createSampleData>): InvestmentActivity[] {
  const closes = data.investments.closes[TRADED]
  const trades: Array<['buy' | 'sell', number, number, number]> = [
    ['buy', 11, 8, 12],
    ['buy', 9, 17, 6],
    ['sell', 7, 21, 5],
    ['buy', 5, 9, 9],
    ['sell', 3, 13, 8],
    ['buy', 1, 20, 4],
  ]
  return trades.map(([side, monthsAgo, day, quantity], i) => {
    let date = dayIn(monthsAgo, day)
    while (isWeekend(date)) date = addDays(date, 1)
    const price = closes.findLast((c) => c.date <= date)!.close
    return {
      investmentTransactionId: `tour-trade-${i}`,
      securityId: `demo-security-${TRADED}`,
      date,
      type: side,
      subtype: side,
      quantity: side === 'buy' ? quantity : -quantity,
      amount: (side === 'buy' ? 1 : -1) * quantity * price,
      price,
      isCashTransfer: false,
    }
  })
}

function createTourSample() {
  const data = createSampleData()
  const { investments } = data
  const wholeFeed = feedWith(data, data.transfers)
  // The trip's flight was booked the month before, so its group reads from everything.
  const feedById = new Map(wholeFeed.map((item) => [item.id, item]))
  const monthOf = (transfers: Transfer[]) => filterByMonth(feedWith(data, transfers), TOUR_MONTH)
  const startDate = addDays(SAMPLE_TODAY, -HISTORY_DAYS)

  const historyOf = (accountId: string): AccountPoint[] =>
    buildAccountHistory({
      holdings: investments.holdings[accountId],
      activity: investments.activity[accountId],
      securities: investments.securities,
      anchorValue: investments.balance[accountId],
      closes: investments.closes,
      splits: [],
      startDate,
      today: SAMPLE_TODAY,
    }).points
  const histories = Object.fromEntries(TOUR_ACCOUNTS.map((id) => [id, historyOf(id)]))

  const tradedHolding = investments.holdings[BROKERAGE].find((h) => h.ticker === TRADED)!

  return {
    accounts: data.accounts as Account[],
    categoryById: new Map<string, Category>(data.categories.map((c) => [c.id, c])),
    /** The month as ToFi shows it. */
    feed: filterByMonth(wholeFeed, TOUR_MONTH),
    /** The same month before ToFi linked any transfer by itself. */
    unlinkedFeed: monthOf(data.transfers.filter((t) => t.source !== 'auto')),
    /** The same month before anyone's payback was linked to what it paid for. */
    unpaidFeed: monthOf(data.transfers.filter((t) => t.kind !== 'reimbursement')),
    trip: data.groups.find((g) => g.id === TRIP)!,
    groupIdByItem: effectiveGroupIdByItemId(data.members, feedById),
    feedById,
    holdings: investments.holdings,
    activity: investments.activity,
    /** Every account's positions, a fund held in two of them as one. */
    mergedHoldings: mergeHoldings(TOUR_ACCOUNTS.map((id) => investments.holdings[id])),
    startDate,
    histories,
    combinedHistory: combineHistoryPoints(TOUR_ACCOUNTS.map((id) => histories[id])),
    traded: {
      holding: tradedHolding,
      inputs: { closes: investments.closes, splits: [], activity: tradesOf(data) },
      share: tradedHolding.institutionValue! / investments.balance[BROKERAGE],
    },
  }
}

let sample: ReturnType<typeof createTourSample> | null = null

/** Everything the tour plays on: one made-up person's month. Built the first time it's needed, then kept. */
export function tourSample() {
  return (sample ??= createTourSample())
}

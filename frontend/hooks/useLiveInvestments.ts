import { useMemo } from 'react'
import { api } from '@/lib/api/client'
import { isInvestmentAccount } from '@/lib/accounts/netWorth'
import { holdingSymbol } from '@/lib/investments/accountHistory'
import { useSubscriptionModel } from '@/lib/featureFlags/subscriptionModel'
import { applyLivePrices, liveBalance } from '@/lib/investments/livePricing'
import { priceRetryDelayMs, shouldRetryPriceFetch } from '@/lib/investments/priceCache'
import { holdingsStatus, isNewConnection, plaidErrorCode, recheckInterval, type HoldingsStatus } from '@/lib/investments/availability'
import type { Account, Holding } from '@/types/domain'

/** Holdings move only when the brokerage reports a trade; Plaid refreshes them about once a day. */
const HOLDINGS_STALE_MS = 5 * 60 * 1000
/** How long a set of quotes is reused before asking Alpaca again. The quota is shared by every user. */
const QUOTES_STALE_MS = 60 * 1000

/** Where one account's holdings stand, read off its query. */
function statusOf(
  account: Account,
  query: { data: Holding[] | undefined; error: unknown } | undefined,
  now: number,
): HoldingsStatus {
  return holdingsStatus({
    count: query?.data?.length,
    failed: query?.error != null,
    errorCode: plaidErrorCode(query?.error),
    balance: account.balances?.current ?? 0,
    isNew: isNewConnection(account.connectedAt, now),
    isBankConnection: account.connectionKind === 'bank',
  })
}

/**
 * Investment accounts at the market's latest prices, for every screen figure that reads their
 * balance — the accounts list, net worth and the account sheet — so the three never disagree.
 *
 * Plaid supplies what only the brokerage knows (share counts, cost basis, cash); Alpaca supplies the
 * price, one snapshots call for every ticker on the screen. A holding keeps Plaid's price wherever
 * Plaid's is newer, and each balance moves by exactly what repricing moved its holdings.
 *
 * Fetching holdings here means one Plaid call per investment account when the screen opens, where
 * before they were fetched only when a sheet opened. The sheet's own holdings query has the same key,
 * so opening one costs nothing more.
 */
export function useLiveInvestments(accounts: Account[] | undefined): {
  accounts: Account[] | undefined
  /** Repriced holdings per investment account id, once its holdings have loaded. */
  holdingsByAccount: Map<string, Holding[]>
  /** Accounts whose holdings call failed, so nothing waits on them (see priceReadiness). */
  failedHoldings: Set<string>
  /** Why an account has no holdings to show, for the ones that don't (see availability.ts). */
  holdingsStatuses: Map<string, HoldingsStatus>
} {
  const isFlagOn = useSubscriptionModel()
  // Without a connection date nothing counts as new, so nothing is asked about again. A bank
  // connection on a ToFi plan has nothing more to load.
  const investmentAccounts = useMemo(
    () =>
      (accounts ?? [])
        .filter(isInvestmentAccount)
        .map((account) => (isFlagOn && account.connectionKind !== 'bank' ? account : { ...account, connectedAt: null })),
    [accounts, isFlagOn],
  )

  const holdingQueries = api.useQueries((t) =>
    investmentAccounts.map((a) =>
      t.investments.holdings(
        { itemId: a.itemId, accountId: a.account_id },
        {
          staleTime: HOLDINGS_STALE_MS,
          // A brokerage connected minutes ago may not have its holdings yet.
          refetchInterval: (data, query) => {
            const now = Date.now()
            return recheckInterval(statusOf(a, { data, error: query.state.error }, now), a.connectedAt, now)
          },
        },
      ),
    ),
  )
  // useQueries hands back a new array every render, so the memos below key on when each query's
  // data last changed rather than on the array.
  const plaidHoldings = holdingQueries.map((q) => q.data)
  const holdingsVersion = holdingQueries.map((q) => `${q.dataUpdatedAt}:${q.errorUpdatedAt}:${q.isError}`).join(',')
  // A gap stops reading as "still loading" with time alone, so the clock running out is a change too.
  const newVersion = investmentAccounts.map((a) => isNewConnection(a.connectedAt, Date.now())).join(',')

  const symbols = useMemo(() => {
    const unique = new Set<string>()
    for (const list of plaidHoldings) {
      for (const h of list ?? []) {
        const symbol = holdingSymbol(h)
        if (symbol) unique.add(symbol)
      }
    }
    return [...unique].sort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [holdingsVersion])

  const quotes = api.investments.latestPrices.useQuery(
    { symbols },
    {
      enabled: symbols.length > 0,
      staleTime: QUOTES_STALE_MS,
      retry: shouldRetryPriceFetch,
      retryDelay: priceRetryDelayMs,
    },
  )

  return useMemo(() => {
    const holdingsByAccount = new Map<string, Holding[]>()
    const balanceById = new Map<string, number>()
    investmentAccounts.forEach((account, i) => {
      const plaid = plaidHoldings[i]
      if (!plaid) return
      // Without quotes (loading, or Alpaca unavailable) holdings and balance stay as Plaid has them.
      const live = quotes.data ? applyLivePrices(plaid, quotes.data) : plaid
      holdingsByAccount.set(account.account_id, live)
      if (account.balances?.current != null) {
        balanceById.set(account.account_id, liveBalance(account.balances.current, plaid, live))
      }
    })

    const repriced = accounts?.map((account) => {
      const balance = balanceById.get(account.account_id)
      if (balance == null || balance === account.balances?.current) return account
      return { ...account, balances: { ...account.balances, current: balance } }
    })
    const failedHoldings = new Set(
      investmentAccounts.filter((_, i) => holdingQueries[i]?.isError).map((a) => a.account_id),
    )
    const now = Date.now()
    const holdingsStatuses = new Map(
      investmentAccounts.map((account, i) => [account.account_id, statusOf(account, holdingQueries[i], now)]),
    )
    return { accounts: repriced, holdingsByAccount, failedHoldings, holdingsStatuses }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accounts, investmentAccounts, holdingsVersion, newVersion, quotes.data])
}

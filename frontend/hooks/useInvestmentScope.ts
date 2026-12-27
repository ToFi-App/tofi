import { useMemo } from 'react'
import { useInvestmentPortfolio } from '@/hooks/useInvestmentPortfolio'
import type { InvestmentHistoryState } from '@/hooks/useInvestmentHistory'
import { combineHistoryStates, mergeHoldings } from '@/lib/investments/portfolio'
import { useSubscriptionModel } from '@/lib/featureFlags/subscriptionModel'
import { isLeftOutOfChart, worstHoldingsStatus } from '@/lib/investments/availability'
import type { Holding } from '@/types/domain'

const TODAY_ISO = new Date().toISOString().slice(0, 10)
const EMPTY_HISTORY: InvestmentHistoryState = {
  history: null,
  inputs: null,
  earliest: TODAY_ISO,
  priceEarliest: TODAY_ISO,
  today: TODAY_ISO,
  isLoading: true,
  isRateLimited: false,
  tradesUnavailable: false,
  trades: 'fetching',
}

/**
 * The investments in view: one account, or every one of them when `accountId` is null (or names an
 * account since unlinked). Their holdings — merged by security across accounts — and their history
 * folded into one. Shared by the Investments screen and the holding page it pushes, so the two
 * always agree on what's in view.
 */
export function useInvestmentScope(accountId: string | null) {
  const portfolio = useInvestmentPortfolio()
  const isFlagOn = useSubscriptionModel()
  const { investmentAccounts, holdingsByAccount, failedHoldings, holdingsStatuses, histories } = portfolio

  const selectedAccount = accountId ? (investmentAccounts.find((a) => a.account_id === accountId) ?? null) : null
  const shownAccounts = useMemo(
    () => (selectedAccount ? [selectedAccount] : investmentAccounts),
    [selectedAccount, investmentAccounts],
  )

  const holdings = useMemo(() => {
    const lists = shownAccounts.map((a) => holdingsByAccount.get(a.account_id)).filter((l): l is Holding[] => l != null)
    return lists.length === 1 ? lists[0] : mergeHoldings(lists)
  }, [shownAccounts, holdingsByAccount])

  // Drawn anyway, an account whose holdings never came would count its whole balance as cash that sat
  // still, and one whose request failed has no line at all, which held back every other account's.
  const leftOutOfChart = useMemo(() => {
    if (!isFlagOn) return []
    return shownAccounts.flatMap((account) => {
      const status = holdingsStatuses.get(account.account_id) ?? 'fetching'
      return isLeftOutOfChart(status) ? [{ accountId: account.account_id, name: account.name, status }] : []
    })
  }, [isFlagOn, shownAccounts, holdingsStatuses])

  const investmentHistory = useMemo(() => {
    const leftOut = new Set(leftOutOfChart.map((a) => a.accountId))
    const charted = shownAccounts.filter((a) => !leftOut.has(a.account_id))
    const states = charted.map((a) => histories.get(a.account_id)).filter((s): s is InvestmentHistoryState => s != null)
    return combineHistoryStates(states) ?? EMPTY_HISTORY
  }, [shownAccounts, leftOutOfChart, histories])

  return {
    portfolio,
    selectedAccount,
    shownAccounts,
    holdings,
    holdingsLoading: shownAccounts.some((a) => !holdingsByAccount.has(a.account_id) && !failedHoldings.has(a.account_id)),
    holdingsFailed: shownAccounts.length > 0 && shownAccounts.every((a) => failedHoldings.has(a.account_id)),
    /** The one status that speaks for every account in view when there are no holdings to show. */
    holdingsStatus: worstHoldingsStatus(shownAccounts.map((a) => holdingsStatuses.get(a.account_id) ?? 'fetching')),
    /** Accounts in view whose value the chart can't include, and why. Empty with the flag off. */
    leftOutOfChart,
    investmentHistory,
  }
}

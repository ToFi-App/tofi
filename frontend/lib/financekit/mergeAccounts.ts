import type { AdaptedAccount } from './adaptAccount'
import type { FinanceKitSyncResult } from './syncEngine'

/**
 * The synthetic itemId every FinanceKit account carries. It exists so account ordering and institution
 * grouping need no special cases — but it is not a Plaid item, so it
 * must never reach a Plaid call site. Use plaidItemIdsFrom wherever itemIds feed Plaid.
 */
export const FINANCEKIT_ITEM_ID = 'financekit'

interface BackendAccounts<A, E> {
  accounts: A[]
  itemErrors: E[]
}

export interface MergedAccounts<A, E> {
  accounts: (A | AdaptedAccount)[]
  itemErrors: E[]
}

/**
 * Folds the FinanceKit sync result into what the backend returned.
 *
 * Without access there are simply no Apple accounts to add, and that is never reported as an error:
 * turning access off in iOS Settings is how someone removes them, so a warning would nag them about
 * their own choice until they undid it. Settings → Apple Accounts shows the state and the way back.
 */
export function mergeFinanceKitIntoAccounts<A, E>(
  backend: BackendAccounts<A, E>,
  financeKit: FinanceKitSyncResult | null,
): MergedAccounts<A, E> {
  return { accounts: [...backend.accounts, ...(financeKit?.accounts ?? [])], itemErrors: backend.itemErrors }
}

/**
 * The distinct Plaid itemIds among a merged account list.
 *
 * TransactionFeedProvider derives itemIds from accounts and hands them to syncDriver.syncNow,
 * useInvestmentTransactions, planCachePrune, and the Plaid MMKV cache. Letting the FinanceKit
 * itemId through would make the driver sync a non-existent Plaid item and make the prune reason
 * about a cache that does not exist — silently, on every launch. Hence the filter has its own test.
 */
export function plaidItemIdsFrom(accounts: { itemId: string }[]): string[] {
  return [...new Set(accounts.map((account) => account.itemId))].filter((id) => id !== FINANCEKIT_ITEM_ID)
}

import { plaidErrorOf } from '../plaid/errors.js'
import { runAfterResponse } from './afterResponse.js'
import { sendToAxiom } from './axiom.js'

/**
 * Permanent, low-volume events about one linked Plaid item that the request/error events in
 * server.ts cannot see, because the failure is caught and handed back to the app as data.
 *
 * Two kinds, both emitted only when something is wrong — a healthy item sends nothing:
 *
 *  - `plaid-item-error`: one item failed inside a call that otherwise succeeded (accounts list,
 *    transaction sync, investment transactions). The client gets it as `itemErrors`, so without
 *    this a revoked consent or a broken login is invisible until a user complains.
 *
 *  - `investment-fetch-anomaly`: an investment fetch whose result suggests transfers are being
 *    lost — Plaid returned transfer-like rows and the cash-transfer filter dropped every one, or
 *    a full-history fetch came back empty for an item that holds investment accounts. Either
 *    is how a brokerage's deposits silently stop pairing (the Schwab cash-security case).
 *
 * Plaid error codes, counts and row shapes only: no amounts, merchant or security names, dates,
 * or transaction/account ids. Never throws, and never delays the response it rides on.
 */

export type PlaidItemOperation = 'accounts.list' | 'transactions.sync' | 'investments.transactions'

interface ItemContext {
  userId: string
  itemId: string
  institutionName: string
}

function baseEvent(diagnostic: string, msg: string, item: ItemContext) {
  return {
    _time: new Date().toISOString(),
    level: 'warn',
    service: 'tofi-backend',
    env: process.env.VERCEL_ENV ?? process.env.NODE_ENV ?? 'development',
    msg,
    diagnostic,
    userId: item.userId,
    itemId: item.itemId,
    institutionName: item.institutionName,
  }
}

function emit(events: object[]): Promise<void> {
  if (events.length === 0) return Promise.resolve()
  try {
    // stdout for live tail; Axiom for the copy that outlasts Vercel's hour of logs.
    for (const event of events) console.warn(JSON.stringify(event))
    return runAfterResponse(sendToAxiom(events)).catch(() => {})
  } catch {
    return Promise.resolve()
  }
}

export async function reportPlaidItemError(input: ItemContext & { operation: PlaidItemOperation; err: unknown }): Promise<void> {
  try {
    const { errorCode, errorType } = plaidErrorOf(input.err)
    await emit([
      {
        ...baseEvent('plaid-item-error', `${input.operation} failed for one item`, input),
        operation: input.operation,
        // Plaid's code and type only, never its message. 'non-plaid-error' covers a network
        // failure or timeout, where there is no Plaid response to read a code from.
        errorCode: errorCode ?? 'non-plaid-error',
        errorType: errorType ?? 'none',
      },
    ])
  } catch {
    // Diagnostics must never fail the request they ride on.
  }
}

/** What one item's investment fetch saw, as the repository counts it. Shapes only. */
export interface InvestmentFetchStats {
  /** Rows Plaid returned, before filtering. */
  fetched: number
  /** Rows that passed the cash-transfer filter and reach the client. */
  kept: number
  /** Investment-type accounts on the item, from the response's own account list. */
  investmentAccounts: number
  /**
   * Dropped rows whose subtype names an external cash movement (deposit, contribution,
   * withdrawal, distribution, transfer): the ones that should usually have been kept.
   */
  droppedTransferLike: Array<{ type: string; subtype: string; rejectedBy: string; securityType: string; sign: 'in' | 'out' | 'zero' }>
}

export function emptyInvestmentFetchStats(): InvestmentFetchStats {
  return { fetched: 0, kept: 0, investmentAccounts: 0, droppedTransferLike: [] }
}

/** A window this wide is a full-history backfill (the client requests 730 days), not the 30-day overlap. */
const FULL_HISTORY_MIN_DAYS = 700

function windowDays(startDate: string, endDate: string): number {
  const ms = new Date(`${endDate}T00:00:00Z`).getTime() - new Date(`${startDate}T00:00:00Z`).getTime()
  return Number.isFinite(ms) ? Math.round(ms / 86_400_000) : 0
}

/** Why a fetch is anomalous, or null when it looks healthy. Exported for tests. */
export function investmentFetchAnomaly(
  stats: InvestmentFetchStats,
  window: { startDate: string; endDate: string },
): 'all-transfers-dropped' | 'empty-full-history' | null {
  // Every transfer-like row lost. kept === 0 rather than "any dropped": an item that keeps its
  // transfers but drops the odd corporate action (a cash/deposit tied to a stock) is healthy,
  // and alerting on it would fire on every sync for that user.
  if (stats.kept === 0 && stats.droppedTransferLike.length > 0) return 'all-transfers-dropped'
  // Two years of nothing on an item that holds investment accounts: history never arrived, or
  // the institution doesn't report it. A bank-only item (no investment accounts) is expected to
  // be empty and must not fire — the client's shared window drags every item to 24 months.
  if (stats.fetched === 0 && stats.investmentAccounts > 0 && windowDays(window.startDate, window.endDate) >= FULL_HISTORY_MIN_DAYS) {
    return 'empty-full-history'
  }
  return null
}

export async function reportInvestmentFetchAnomaly(
  input: ItemContext & { stats: InvestmentFetchStats; window: { startDate: string; endDate: string } },
): Promise<void> {
  try {
    const reason = investmentFetchAnomaly(input.stats, input.window)
    if (!reason) return
    const droppedShapes: Record<string, number> = {}
    for (const row of input.stats.droppedTransferLike) {
      const key = `${row.type}/${row.subtype} rejectedBy=${row.rejectedBy} security=${row.securityType} sign=${row.sign}`
      droppedShapes[key] = (droppedShapes[key] ?? 0) + 1
    }
    await emit([
      {
        ...baseEvent('investment-fetch-anomaly', `investment fetch looks wrong: ${reason}`, input),
        reason,
        windowDays: windowDays(input.window.startDate, input.window.endDate),
        fetched: input.stats.fetched,
        kept: input.stats.kept,
        investmentAccounts: input.stats.investmentAccounts,
        droppedTransferLike: input.stats.droppedTransferLike.length,
        droppedShapes,
      },
    ])
  } catch {
    // Diagnostics must never fail the request they ride on.
  }
}

import type { InvestmentsTransactionsGetRequest, PlaidApi } from 'plaid'

// Holdings for one investment account, with the security catalog already joined in —
// Plaid returns holdings and securities as two parallel arrays keyed by security_id, and
// no client should have to re-do that join.
export interface Holding {
  securityId: string
  /** Security display name ("Vanguard Total Stock Market ETF"), null for unknowns. */
  name: string | null
  /**
   * Ticker symbol ("VTI"); null for e.g. cash-equivalent sweep positions. The symbol the security
   * trades under today once tickerResolutionService has run, which can differ from Plaid's.
   */
  ticker: string | null
  /** Plaid's ticker, present only when it was corrected above (Plaid's stale "ACIC" for ACHR). */
  plaidTicker?: string | null
  /**
   * Plaid's security name, present only when `name` was replaced with the corrected ticker's
   * current company name (Plaid can keep a SPAC's name, as it keeps its ticker).
   */
  plaidName?: string | null
  /**
   * False when the market price for `ticker` must not replace the institution's: the symbol could
   * not be tied to this security. Absent means trusted.
   */
  marketPriceTrusted?: boolean
  /** CUSIP from Plaid's security catalog, when the institution and Plaid account expose it. */
  cusip?: string | null
  /** Plaid security type: 'equity' | 'etf' | 'mutual fund' | 'cash' | 'fixed income' | 'cryptocurrency' | ... */
  type: string | null
  quantity: number
  /** Market value as the institution reports it. */
  institutionValue: number | null
  /** Total cost basis for the position (not per share). */
  costBasis: number | null
  /** Latest per-share price as the institution reports it. */
  institutionPrice: number | null
  /** Previous trading session's close, for day-change math. May lag by institution. */
  closePrice: number | null
  /**
   * When the institution priced this holding — the instant `institutionValue` actually
   * describes, which is NOT when we fetched it. Brokerages commonly reprice once a day after
   * close, so a holding fetched seconds ago can carry a price from two days back.
   *
   * ISO 8601. Precision varies by institution and is deliberately preserved rather than
   * normalized: `institution_price_datetime` gives a full timestamp, `institution_price_as_of`
   * only a date, and rounding the second into the first would invent a time of day the
   * institution never reported. Null when the institution never dates its prices.
   */
  priceAsOf: string | null
  /** Parsed option details when the security is a contract — display "NFLX 355C", never the raw OCC symbol. */
  optionContract: { underlyingTicker: string | null; contractType: string; strikePrice: number } | null
  isoCurrencyCode: string | null
}

/**
 * One movement of cash across an investment account's boundary — money the user put in or took
 * out. Deliberately NOT the account's full activity: trades, fees and dividends are filtered out
 * at the source (see CASH_TRANSFER_SUBTYPES) and never reach the client.
 *
 * Carries no security fields for that reason. A contribution has no security, so the
 * holdings/securities join Holding above needs has nothing to join here.
 */
export interface InvestmentTransaction {
  investmentTransactionId: string
  accountId: string
  date: string
  /** Institution's own description, e.g. "ACH Deposit". */
  name: string
  /**
   * Plaid convention: positive when cash is DEBITED (a withdrawal), negative when credited (a
   * contribution arriving). Identical to the feed's positive-is-money-out convention, so nothing
   * downstream flips the sign.
   */
  amount: number
  /** 'contribution' | 'deposit' | 'withdrawal' | 'distribution' | 'transfer' */
  subtype: string
}

/**
 * One row of an account's FULL activity — trades, fees, dividends and transfers alike — for
 * rebuilding its past positions. Deliberately a different type from InvestmentTransaction above and
 * served by a different procedure: these rows must never reach the feed, the matcher or net worth,
 * where a buy reads exactly like spending (see CASH_TRANSFER_SUBTYPES).
 */
export interface InvestmentActivity {
  investmentTransactionId: string
  date: string
  securityId: string | null
  type: string
  subtype: string
  /** Units moved: positive into the account (a buy), negative out (a sell). */
  quantity: number
  /** Cash moved, Plaid convention: positive when cash leaves the account's cash balance. */
  amount: number
  price: number
  /** Money crossing the account boundary: the deposits and withdrawals the chart's gain leaves out. */
  isCashTransfer: boolean
}

/** The securities an account's activity names, including ones no longer held. */
export interface ActivitySecurity {
  securityId: string
  /** Corrected the same way as Holding.ticker (see tickerResolutionService). */
  ticker: string | null
  /** Plaid's ticker, present only when it was corrected. */
  plaidTicker?: string | null
  /** False when Alpaca's closes for `ticker` must not price this security. Absent means trusted. */
  marketPriceTrusted?: boolean
  cusip?: string | null
  type: string | null
  isOption: boolean
}

/**
 * The only investment subtypes this app ingests: cash crossing the boundary between the user and
 * the brokerage. These are the rows that have a counterpart in a linked checking account, which is
 * the entire reason the investments product is read at all — /transactions/sync returns nothing
 * for investment accounts, so without these a checking->brokerage transfer has no second leg and
 * gets counted as spending.
 *
 * Everything else is deliberately excluded, at the source rather than downstream:
 *  - buys and sells carry the full traded amount with a sign that reads exactly like spending and
 *    income, so a single rebalance would distort a month more than the bug this feature fixes;
 *  - fees and share transfers are portfolio activity, not household money;
 *  - dividends and interest are real income, but they have no counterpart to pair with, and
 *    letting them into the matcher meant they could be silently paired away as a transfer leg.
 *
 * Filtering here rather than in the client is what makes all of that structural: trades never
 * cross the wire, never enter the cache, and cannot be reintroduced by a downstream mistake.
 *
 * A WHITELIST, deliberately. Plaid adds subtypes over time and an unrecognized one is dropped,
 * which at worst leaves a genuine transfer unpaired (money stays counted — the safe direction).
 */
const CASH_TRANSFER_SUBTYPES = new Set(['contribution', 'deposit', 'withdrawal', 'distribution', 'transfer'])

/**
 * The subtype whitelist alone is not enough: Plaid types corporate actions — a distribution, a
 * spinoff, sale proceeds settling — as `type: 'cash'` with subtype `deposit`, and those slip
 * straight through it. They read as transfers but are money appearing INSIDE the brokerage, with
 * no counterpart in any linked account to pair against ("CROWDSTRIKE HLDGS INC CL A - DIST").
 *
 * `security_id` is what separates them. A genuine external transfer moves cash and names no
 * security; anything Plaid could attach a security to happened inside the account.
 *
 * The bias is deliberate. Dropping a real transfer leaves its checking-side leg counted as
 * spending — the mild, self-correcting direction this codebase prefers. Admitting a corporate
 * action invents income, or lets the matcher pair it away against unrelated real money.
 *
 * `type` is NOT part of the test, deliberately. Institutions disagree on vocabulary for the same
 * event: Fidelity reports external funding as `cash`/`transfer`, Robinhood as `transfer`/
 * `transfer`. Requiring `cash` silently dropped every Robinhood contribution and withdrawal —
 * their whole visible history — while keeping Fidelity's identical rows.
 *
 * `quantity` is what covers the case the `type` check was really there for: a SHARE transfer,
 * which is portfolio activity rather than household money. Moving units means non-zero quantity
 * (negative when leaving), moving only cash means zero. It is the better test on two counts —
 * it is non-nullable, so it holds even when an institution omits the security_id that a share
 * transfer ought to carry, and it describes what actually distinguishes the two events rather
 * than which word one institution happened to use.
 */
const CASH_TRANSFER_TYPES = new Set(['cash', 'transfer'])

type CashTransferCandidate = {
  type: string
  subtype: string
  security_id?: string | null
  quantity?: number
}

/** Which check rejects a row as a cash transfer, or null when it is one. Order matches the checks. */
export type CashTransferRejection = 'security' | 'quantity' | 'type' | 'subtype'

/** The fields of a Plaid security this filter reads. */
type SecurityLike = { is_cash_equivalent?: boolean | null; type?: string | null }

/**
 * Whether a security is Plaid's cash itself (the "U S Dollar" security, `type: 'cash'`) rather
 * than an asset.
 *
 * Plaid files cash movements against it. Schwab reports every external transfer that way
 * (`transfer/transfer` against the cash security, zero quantity), and in Sandbox every cash
 * contribution carries it with a quantity equal to its amount (-1200 units at price 1). The
 * security/quantity checks below dropped all of them — for a real Schwab item, 0 of 204 rows
 * kept, its 7 transfers among the dropped. Those are still household money crossing the boundary;
 * what the checks exist to keep out is a SHARE transfer or a corporate action, which names a real
 * security.
 *
 * `type === 'cash'` only, deliberately NOT `is_cash_equivalent`. Money market and sweep funds are
 * flagged cash-equivalent too, and an institution that records an internal sweep as a `transfer`
 * against its sweep fund would pass this filter and read as money leaving the account. The real
 * Schwab data needs only the cash security; widen this if a log shows a sweep fund on a genuine
 * external transfer.
 */
function isCashSecurity(security: SecurityLike | undefined): boolean {
  return security?.type === 'cash'
}

function cashTransferRejection(txn: CashTransferCandidate, securityById?: Map<string, SecurityLike>): CashTransferRejection | null {
  // A cash security's units are dollars, so neither its id nor its quantity marks portfolio
  // activity. Unknown ids (not in the response's securities) stay rejected: the safe direction.
  const cashMovement = txn.security_id ? isCashSecurity(securityById?.get(txn.security_id)) : false
  if (txn.security_id && !cashMovement) return 'security'
  if (txn.quantity && !cashMovement) return 'quantity'
  if (!CASH_TRANSFER_TYPES.has(txn.type.toLowerCase())) return 'type'
  if (!CASH_TRANSFER_SUBTYPES.has(txn.subtype.toLowerCase())) return 'subtype'
  return null
}

function isCashTransfer(txn: CashTransferCandidate, securityById?: Map<string, SecurityLike>): boolean {
  return cashTransferRejection(txn, securityById) === null
}

/**
 * TEMPORARY — see droppedInvestmentRowsDiagnostic. What getTransactions saw and threw away, as
 * shapes only: no amounts, names, dates or ids.
 */
export interface InvestmentFetchDiagnostics {
  fetched: number
  kept: number
  /** Kept rows as subtype + sign — a deposit arriving as 'out' would never pair. */
  keptShapes: Array<{ subtype: string; sign: 'in' | 'out' | 'zero' }>
  /** Dropped rows that look like they could be a transfer: a cash/transfer type or subtype. */
  nearMisses: Array<{
    type: string
    subtype: string
    rejectedBy: CashTransferRejection
    hasSecurity: boolean
    hasQuantity: boolean
    sign: 'in' | 'out' | 'zero'
  }>
}

/** A dropped row worth reporting: anything but an ordinary trade or fee. */
function isNearMiss(txn: CashTransferCandidate): boolean {
  return CASH_TRANSFER_TYPES.has(txn.type.toLowerCase()) || CASH_TRANSFER_SUBTYPES.has(txn.subtype.toLowerCase())
}

/**
 * Bounds one item's paging the way MAX_PAGES_PER_ITEM bounds transactionSyncService. Unlike
 * /transactions/sync there is no cursor to resume from, so an undrained item simply returns
 * what it got — the client's 24-month backfill window is re-requested on the next sync and the
 * merge is idempotent by investmentTransactionId.
 */
export const MAX_INVESTMENT_PAGES = 10

const INVESTMENT_PAGE_SIZE = 500

export const investmentRepository = {
  async getHoldings(client: PlaidApi, accessToken: string, accountId: string): Promise<Holding[]> {
    const response = await client.investmentsHoldingsGet({
      access_token: accessToken,
      options: { account_ids: [accountId] },
    } as never)

    const securityById = new Map(response.data.securities.map((s) => [s.security_id, s]))
    return response.data.holdings.map((holding) => {
      const security = securityById.get(holding.security_id)
      return {
        securityId: holding.security_id,
        name: security?.name ?? null,
        ticker: security?.ticker_symbol ?? null,
        cusip: security?.cusip ?? null,
        type: security?.type ?? null,
        quantity: holding.quantity,
        institutionValue: holding.institution_value ?? null,
        costBasis: holding.cost_basis ?? null,
        institutionPrice: holding.institution_price ?? null,
        closePrice: security?.close_price ?? null,
        // Datetime first: same fact at higher precision when the institution reports it.
        priceAsOf: holding.institution_price_datetime ?? holding.institution_price_as_of ?? null,
        optionContract: security?.option_contract
          ? {
              underlyingTicker: security.option_contract.underlying_security_ticker ?? null,
              contractType: security.option_contract.contract_type,
              strikePrice: security.option_contract.strike_price,
            }
          : null,
        isoCurrencyCode: holding.iso_currency_code ?? null,
      }
    })
  },

  /**
   * When Plaid last reached the institution for investments data. It moves on every successful
   * check, whether or not anything changed, so it is how current the positions are rather than when
   * they last differed. /item/get is not billed per call.
   */
  async getInvestmentsSyncedAt(client: PlaidApi, accessToken: string): Promise<string | null> {
    const response = await client.itemGet({ access_token: accessToken })
    return response.data.status?.investments?.last_successful_update ?? null
  },

  async getAccountActivity(
    client: PlaidApi,
    accessToken: string,
    accountId: string,
    startDate: string,
    endDate: string,
  ): Promise<{ transactions: InvestmentActivity[]; securities: ActivitySecurity[] }> {
    const transactions: InvestmentActivity[] = []
    const securities = new Map<string, ActivitySecurity>()

    for (let page = 0; page < MAX_INVESTMENT_PAGES; page++) {
      const request: InvestmentsTransactionsGetRequest = {
        access_token: accessToken,
        start_date: startDate,
        end_date: endDate,
        options: { account_ids: [accountId], count: INVESTMENT_PAGE_SIZE, offset: transactions.length },
      }
      const response = await client.investmentsTransactionsGet(request)

      const rows = response.data.investment_transactions
      const activitySecurityById = new Map<string, SecurityLike>(response.data.securities.map((s) => [s.security_id, s]))
      for (const txn of rows) {
        transactions.push({
          investmentTransactionId: txn.investment_transaction_id,
          date: txn.date,
          securityId: txn.security_id ?? null,
          type: txn.type,
          subtype: txn.subtype,
          quantity: txn.quantity,
          amount: txn.amount,
          price: txn.price,
          isCashTransfer: isCashTransfer(txn, activitySecurityById),
        })
      }
      for (const security of response.data.securities) {
        if (securities.has(security.security_id)) continue
        securities.set(security.security_id, {
          securityId: security.security_id,
          ticker: security.ticker_symbol ?? null,
          cusip: security.cusip ?? null,
          type: security.type ?? null,
          isOption: security.option_contract != null,
        })
      }

      // Same drain rules as getTransactions below.
      if (rows.length === 0) break
      if (transactions.length >= response.data.total_investment_transactions) break
    }

    return { transactions, securities: [...securities.values()] }
  },

  async getTransactions(
    client: PlaidApi,
    accessToken: string,
    startDate: string,
    endDate: string,
    diagnostics?: InvestmentFetchDiagnostics,
  ): Promise<InvestmentTransaction[]> {
    const collected: InvestmentTransaction[] = []
    // Paging offset counts rows Plaid RETURNED, not rows that survived the filter. Using the
    // filtered length would re-request everything a page dropped, and on an account that trades
    // heavily the drain would never advance past its first page.
    let fetchedCount = 0

    for (let page = 0; page < MAX_INVESTMENT_PAGES; page++) {
      const request: InvestmentsTransactionsGetRequest = {
        access_token: accessToken,
        start_date: startDate,
        end_date: endDate,
        options: { count: INVESTMENT_PAGE_SIZE, offset: fetchedCount },
      }
      const response = await client.investmentsTransactionsGet(request)

      const rows = response.data.investment_transactions
      const securityById = new Map<string, SecurityLike>(response.data.securities.map((s) => [s.security_id, s]))
      fetchedCount += rows.length
      for (const txn of rows) {
        const rejectedBy = cashTransferRejection(txn, securityById)
        if (rejectedBy) {
          if (diagnostics && isNearMiss(txn)) {
            diagnostics.nearMisses.push({
              type: txn.type,
              subtype: txn.subtype,
              rejectedBy,
              hasSecurity: Boolean(txn.security_id),
              hasQuantity: Boolean(txn.quantity),
              // Plaid convention: positive is cash leaving the account.
              sign: txn.amount > 0 ? 'out' : txn.amount < 0 ? 'in' : 'zero',
            })
          }
          continue
        }
        diagnostics?.keptShapes.push({ subtype: txn.subtype, sign: txn.amount > 0 ? 'out' : txn.amount < 0 ? 'in' : 'zero' })
        collected.push({
          investmentTransactionId: txn.investment_transaction_id,
          accountId: txn.account_id,
          date: txn.date,
          name: txn.name,
          amount: txn.amount,
          subtype: txn.subtype,
        })
      }

      // An empty page ends the drain regardless of what total reports: some institutions
      // over-report total_investment_transactions, and trusting it would spin to MAX pages.
      if (rows.length === 0) break
      if (fetchedCount >= response.data.total_investment_transactions) break
    }

    if (diagnostics) {
      diagnostics.fetched = fetchedCount
      diagnostics.kept = collected.length
    }
    return collected
  },
}

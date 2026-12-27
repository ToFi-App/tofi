import { reachesPastOverlap } from './window'

/**
 * What to say, and whether to ask again, when a brokerage's holdings or trades come back empty,
 * partial or not at all.
 *
 * Plaid loads a new connection in the background, usually within minutes, and until it's done can
 * answer with an error, with nothing, or with only the last month — none of which says "not yet"
 * reliably. So for a while after connecting a gap is taken as still loading and asked about again;
 * after that it's taken as what the brokerage shares.
 */
const NEW_CONNECTION_MS = 10 * 60 * 1000

/** How often a new connection is asked about again. Reading what Plaid already holds isn't billed per call. */
export const RECHECK_MS = 30 * 1000

/** How soon after one pull to refresh another reloads investments again. */
const RELOAD_COOLDOWN_MS = 30 * 1000

export function isNewConnection(connectedAt: string | null | undefined, now: number): boolean {
  return connectedAt != null && now - Date.parse(connectedAt) < NEW_CONNECTION_MS
}

/** Plaid's error_code on a failed request, when it was Plaid that refused. */
export function plaidErrorCode(error: unknown): string | undefined {
  return (error as { data?: { plaidErrorCode?: string } } | null | undefined)?.data?.plaidErrorCode
}

/** A failure waiting can fix: Plaid says it isn't ready, or a new connection's request never got an answer. */
export function isPassingFailure(errorCode: string | undefined, isNew: boolean): boolean {
  return errorCode === 'PRODUCT_NOT_READY' || (isNew && errorCode === undefined)
}

/** `fetching` is this request in flight; `loading` is Plaid still collecting from the brokerage. */
export type HoldingsStatus = 'fetching' | 'loading' | 'ready' | 'missing' | 'relink' | 'failed' | 'bank-only'

export function holdingsStatus(input: {
  /** How many holdings came back; undefined until some answer has. */
  count: number | undefined
  failed: boolean
  errorCode: string | undefined
  balance: number
  isNew: boolean
  /** Shared through a bank connection on a ToFi plan, which only ever brings the balance. */
  isBankConnection?: boolean
}): HoldingsStatus {
  const { count, failed, errorCode, balance, isNew } = input
  if (input.isBankConnection) return Math.abs(balance) < 0.01 ? 'ready' : 'bank-only'
  if (count === undefined) {
    if (!failed) return 'fetching'
    if (isPassingFailure(errorCode, isNew)) return 'loading'
    return errorCode === 'ADDITIONAL_CONSENT_REQUIRED' ? 'relink' : 'failed'
  }
  // An empty account with nothing in it is just empty; one with a balance is missing its holdings.
  if (count > 0 || Math.abs(balance) < 0.01) return 'ready'
  return isNew ? 'loading' : 'missing'
}

export type TradesStatus = 'fetching' | 'loading' | 'ready' | 'none' | 'incomplete' | 'unavailable'

export function tradesStatus(input: {
  /** The date of every activity row; undefined until some answer has come. */
  dates: string[] | undefined
  failed: boolean
  errorCode: string | undefined
  /** The rebuilt history found shares it can't account for (see AccountHistory). */
  incomplete: boolean
  isNew: boolean
  today: string
}): TradesStatus {
  const { dates, failed, errorCode, incomplete, isNew, today } = input
  if (dates === undefined) {
    if (!failed) return 'fetching'
    return isPassingFailure(errorCode, isNew) ? 'loading' : 'unavailable'
  }
  if (isNew && !dates.some((date) => reachesPastOverlap(date, today))) return 'loading'
  if (dates.length === 0) return 'none'
  return incomplete ? 'incomplete' : 'ready'
}

/** A query's refetchInterval: ask again while a new connection is still loading, then stop. */
export function recheckInterval(
  status: HoldingsStatus | TradesStatus,
  connectedAt: string | null | undefined,
  now: number,
): number | false {
  return status === 'loading' && isNewConnection(connectedAt, now) ? RECHECK_MS : false
}

export function shouldReloadInvestments(lastReloadAt: number | null, now: number): boolean {
  return lastReloadAt === null || now - lastReloadAt >= RELOAD_COOLDOWN_MS
}

/** Most worth knowing first: what will pass, then what the user can fix, then what they can't. */
const HOLDINGS_ORDER: HoldingsStatus[] = ['fetching', 'loading', 'relink', 'bank-only', 'failed', 'missing', 'ready']
const TRADES_ORDER: TradesStatus[] = ['fetching', 'loading', 'unavailable', 'incomplete', 'none', 'ready']

export function worstHoldingsStatus(statuses: HoldingsStatus[]): HoldingsStatus {
  return HOLDINGS_ORDER.find((status) => statuses.includes(status)) ?? 'ready'
}

export function combineTradesStatus(statuses: TradesStatus[]): TradesStatus {
  return TRADES_ORDER.find((status) => statuses.includes(status)) ?? 'ready'
}

/** What stands in for the page when there are no holdings to draw it from. */
export function holdingsMessage(status: HoldingsStatus): string {
  switch (status) {
    case 'loading':
      return 'Your holdings are still loading from your brokerage. This usually takes a few minutes.'
    case 'relink':
      return 'This institution needs to be reconnected to share holdings. Remove and relink it from Settings → Institutions.'
    case 'failed':
      return 'Couldn’t load holdings. Pull down to try again.'
    case 'bank-only':
      return 'This account came with a bank connection, which only shares its balance. Connect investments to see its holdings.'
    case 'missing':
      return 'Your brokerage hasn’t shared the holdings for this account, only its balance. Pull down to check again.'
    default:
      return 'No holdings to show'
  }
}

/** The note under a chart whose past may be wrong for want of trades, or null when it needs none. */
export function tradesNote(status: TradesStatus, isSeveral: boolean): string | null {
  const from = isSeveral ? 'for some of these accounts' : 'from your brokerage'
  switch (status) {
    case 'loading':
      return `Past trades are still loading ${from}, so earlier values may change.`
    case 'unavailable':
      return `Past trades aren’t available ${from}, so earlier values assume today’s holdings were held throughout.`
    case 'none':
      return `No past trades came through ${from}, so earlier values assume today’s holdings were held throughout.`
    case 'incomplete':
      return `Some past trades are missing${isSeveral ? ` ${from}` : ''}, so earlier values may be off.`
    default:
      return null
  }
}

/** Accounts whose value can't be drawn over time because their holdings never came. */
export function isLeftOutOfChart(status: HoldingsStatus): boolean {
  return status !== 'ready' && status !== 'fetching'
}

export function chartOmissionNote(accounts: Array<{ name: string; status: HoldingsStatus }>): string | null {
  if (accounts.length === 0) return null
  const allLoading = accounts.every((a) => a.status === 'loading')
  const isOne = accounts.length === 1
  const who = isOne ? `${accounts[0].name} isn’t` : `${accounts.length} accounts aren’t`
  const whose = isOne ? 'its' : 'their'
  return allLoading
    ? `${who} in this chart yet. ${isOne ? 'Its' : 'Their'} holdings are still loading.`
    : `${who} in this chart because ${whose} holdings aren’t available.`
}

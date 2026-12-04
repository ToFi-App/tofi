import { createHash } from 'node:crypto'

/**
 * A shape-only tally of the rows one Plaid call returned for an item, per account, and what the
 * backend did with each — the general answer to "why is this account's data missing?".
 *
 * Bug-specific checks only catch the bug someone already imagined. This records the same facts for
 * every fetch instead: how many rows Plaid sent for each account (zero included, for an account
 * Plaid lists but sent nothing for), how far back they reach, what kinds of rows they were, and —
 * through countedFilter — every row a filter dropped and why. Questions are then asked of the logs
 * (an Axiom query) rather than written into code ahead of time.
 *
 * Privacy is enforced here, not left to callers. A shape is built only from the fields in
 * RowShape, each reduced to a short lowercase token (anything else becomes 'other'); an amount is
 * reduced to its sign the moment it arrives; dates become "days ago"; account ids are hashed. No
 * amount, name, merchant, security, calendar date or raw id can reach the summary.
 */

/** The only row fields a shape may be built from. Anything else a caller passes is ignored. */
export interface RowShape {
  /** Plaid's type: investment type ('cash', 'buy'), or a holding's security type ('etf'). */
  type?: string | null
  subtype?: string | null
  /** The type of the security a row is filed against, or 'none' when it names none. */
  securityType?: string | null
  /** Read for its sign only, Plaid convention: positive is money leaving. Never stored. */
  amount?: number | null
  pending?: boolean | null
  /** How the backend classified the row, for rows it passes on but labels ('cash-transfer'). */
  classification?: string | null
}

export interface RowFacts {
  accountId: string | null | undefined
  /** YYYY-MM-DD. Kept only as days before today. */
  date?: string | null
  shape: RowShape
}

export interface ShapeCount {
  shape: string
  outcome: string
  count: number
}

export interface AccountProfileSummary {
  /** Hashed account id: accountRef(accountId) recomputes it for an account a user reports. */
  account: string
  accountType: string | null
  accountSubtype: string | null
  received: number
  kept: number
  /** Dropped rows by filter reason ('investments.cash-transfer:security'). */
  dropped: Record<string, number>
  oldestDaysAgo: number | null
  newestDaysAgo: number | null
  /** Rows per age band, so a history that stops short shows where it stops. */
  ageBands: Record<string, number>
  /** Arrays rather than shape-keyed objects: Axiom makes a column of every distinct object key. */
  shapes: ShapeCount[]
  /** The shapes on the oldest day: what a history rebuild sees first. */
  firstDayShapes: ShapeCount[]
}

export interface DataProfileSummary {
  source: string
  context: Record<string, string | number | boolean>
  accounts: AccountProfileSummary[]
  /** Accounts past MAX_ACCOUNTS, counted but not itemised. */
  accountsOmitted: number
}

/** Caps that keep one event bounded whatever an institution sends. */
const MAX_ACCOUNTS = 40
const MAX_SHAPES = 40
const OVERFLOW_SHAPE = 'other-shapes'

const TOKEN = /^[a-z0-9][a-z0-9 _.:-]{0,39}$/

/** A field value as a short safe token. Free text (a name, an id-like string) becomes 'other'. */
export function token(value: string | null | undefined): string {
  if (value == null || value === '') return 'none'
  const lower = value.trim().toLowerCase()
  return TOKEN.test(lower) && !/\d{4,}/.test(lower) ? lower : 'other'
}

/** A stable, non-reversible reference to an account: the first 12 hex of its id's SHA-256. */
export function accountRef(accountId: string | null | undefined): string {
  if (!accountId) return 'none'
  return createHash('sha256').update(accountId).digest('hex').slice(0, 12)
}

function signOf(amount: number | null | undefined): string | null {
  if (amount == null || !Number.isFinite(amount)) return null
  return amount > 0 ? 'out' : amount < 0 ? 'in' : 'zero'
}

/** Builds the shape string from the allowlisted fields only. Exported for tests. */
export function shapeKey(shape: RowShape): string {
  const parts = [`${token(shape.type)}/${token(shape.subtype)}`]
  if (shape.securityType !== undefined) parts.push(`security=${token(shape.securityType)}`)
  const sign = signOf(shape.amount)
  if (sign) parts.push(`sign=${sign}`)
  if (shape.pending != null) parts.push(shape.pending ? 'pending' : 'posted')
  if (shape.classification !== undefined) parts.push(`as=${token(shape.classification)}`)
  return parts.join(' ')
}

const DAY_MS = 86_400_000

/** Whole days from one YYYY-MM-DD to another; 0 when either is unreadable. */
export function daysBetween(startDate: string, endDate: string): number {
  const ms = Date.parse(`${endDate}T00:00:00Z`) - Date.parse(`${startDate}T00:00:00Z`)
  return Number.isFinite(ms) ? Math.round(ms / DAY_MS) : 0
}

function daysAgo(date: string | null | undefined, today: string): number | null {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null
  const ms = Date.parse(`${today}T00:00:00Z`) - Date.parse(`${date}T00:00:00Z`)
  return Number.isFinite(ms) ? Math.round(ms / DAY_MS) : null
}

function ageBand(days: number): string {
  if (days < 0) return 'future'
  if (days <= 30) return '0-30d'
  if (days <= 90) return '31-90d'
  if (days <= 180) return '91-180d'
  if (days <= 365) return '181-365d'
  if (days <= 730) return '366-730d'
  return '730d+'
}

interface AccountTally {
  accountType: string | null
  accountSubtype: string | null
  received: number
  kept: number
  dropped: Map<string, number>
  oldest: number | null
  newest: number | null
  ageBands: Map<string, number>
  shapes: Map<string, number>
  firstDay: Map<string, number>
}

function bump(map: Map<string, number>, key: string, cap = Infinity): void {
  if (!map.has(key) && map.size >= cap) key = OVERFLOW_SHAPE
  map.set(key, (map.get(key) ?? 0) + 1)
}

function shapeCounts(map: Map<string, number>): ShapeCount[] {
  return [...map]
    .map(([key, count]) => {
      const at = key.lastIndexOf(' -> ')
      return at < 0 ? { shape: key, outcome: 'none', count } : { shape: key.slice(0, at), outcome: key.slice(at + 4), count }
    })
    .sort((a, b) => b.count - a.count)
}

export class DataProfile {
  private readonly accounts = new Map<string, AccountTally>()
  private readonly context: Record<string, string | number | boolean> = {}

  constructor(
    readonly source: string,
    private readonly today: string = new Date().toISOString().slice(0, 10),
  ) {}

  private tally(accountId: string | null | undefined): AccountTally {
    const ref = accountRef(accountId)
    let t = this.accounts.get(ref)
    if (!t) {
      t = {
        accountType: null,
        accountSubtype: null,
        received: 0,
        kept: 0,
        dropped: new Map(),
        oldest: null,
        newest: null,
        ageBands: new Map(),
        shapes: new Map(),
        firstDay: new Map(),
      }
      this.accounts.set(ref, t)
    }
    return t
  }

  /**
   * An account the response lists, whether or not any row arrives for it. This is what makes
   * "Plaid knows the account but sent nothing for it" visible as received: 0.
   */
  noteAccount(accountId: string | null | undefined, info: { type?: string | null; subtype?: string | null } = {}): void {
    const t = this.tally(accountId)
    if (info.type !== undefined) t.accountType = token(info.type)
    if (info.subtype !== undefined) t.accountSubtype = token(info.subtype)
  }

  /** Facts about the call itself: window size, pages, whether paging was cut short. */
  setContext(key: string, value: string | number | boolean): void {
    if (typeof value === 'number') this.context[key] = Number.isFinite(value) ? value : -1
    else if (typeof value === 'boolean') this.context[key] = value
    else this.context[key] = token(value)
  }

  /** One row Plaid returned and passed on. `outcome` names what happened to it ('added'). */
  record(row: RowFacts, outcome = 'kept'): void {
    this.add(row, token(outcome), true)
  }

  /** One row Plaid returned that a filter dropped, with the filter's reason. */
  drop(row: RowFacts, reason: string): void {
    const why = token(reason)
    this.add(row, `dropped:${why}`, false)
    const t = this.tally(row.accountId)
    t.dropped.set(why, (t.dropped.get(why) ?? 0) + 1)
  }

  private add(row: RowFacts, outcome: string, kept: boolean): void {
    const t = this.tally(row.accountId)
    t.received++
    if (kept) t.kept++
    const key = `${shapeKey(row.shape)} -> ${outcome}`
    bump(t.shapes, key, MAX_SHAPES)

    const days = daysAgo(row.date, this.today)
    if (days == null) return
    bump(t.ageBands, ageBand(days))
    if (t.newest == null || days < t.newest) t.newest = days
    if (t.oldest == null || days > t.oldest) {
      t.oldest = days
      t.firstDay = new Map()
    }
    if (days === t.oldest) bump(t.firstDay, key, MAX_SHAPES)
  }

  summary(): DataProfileSummary {
    const entries = [...this.accounts]
    return {
      source: this.source,
      context: { ...this.context },
      accounts: entries.slice(0, MAX_ACCOUNTS).map(([account, t]) => ({
        account,
        accountType: t.accountType,
        accountSubtype: t.accountSubtype,
        received: t.received,
        kept: t.kept,
        dropped: Object.fromEntries(t.dropped),
        oldestDaysAgo: t.oldest,
        newestDaysAgo: t.newest,
        ageBands: Object.fromEntries(t.ageBands),
        shapes: shapeCounts(t.shapes),
        firstDayShapes: shapeCounts(t.firstDay),
      })),
      accountsOmitted: Math.max(0, entries.length - MAX_ACCOUNTS),
    }
  }
}

/**
 * The way backend code removes Plaid rows, so every drop is counted with its reason. `reject`
 * returns why a row is dropped, or null to keep it; `facts` describes a row for the tally. With no
 * profile it is a plain filter. A new filter on Plaid data should go through this rather than
 * Array.filter, or what it drops is invisible to the profile.
 */
export function countedFilter<T>(
  rows: readonly T[],
  profile: DataProfile | undefined,
  stage: string,
  facts: (row: T) => RowFacts,
  reject: (row: T) => string | null,
): T[] {
  const kept: T[] = []
  for (const row of rows) {
    const reason = reject(row)
    if (reason == null) {
      kept.push(row)
      profile?.record(facts(row))
    } else {
      profile?.drop(facts(row), `${stage}:${reason}`)
    }
  }
  return kept
}

import { countsTowardTotals } from '@/lib/transactions/totals'
import { aggregateMonth } from '@/lib/transactions/aggregateMonth'
import type { FeedItem } from '@/lib/transactions/resolveFeed'
import type { Category } from '@/types/domain'

/**
 * The year-end recap ("Your 2026 in ToFi"), worked out on the device from the cached feed. The
 * transactions never leave the phone for this, same as everywhere else in the app.
 *
 * Spending is counted by the app's own rules, the ones every monthly total uses: aggregateMonth
 * over the year's slice, so transfers, card payments, investment trades and pending charges stay
 * out, and a reimbursed expense counts only what's left after the payback. A recap that called a
 * card payment "spending" would say something wildly wrong about the user's year, so it goes one
 * step further than the totals and leaves out unpaired payments and transfers too
 * (isUnpairedMovement).
 */

export interface WrapCategory {
  id: string
  name: string
  color: string
  icon: string | null
  amount: number
  /** Of the year's spending, 0–1. */
  share: number
}

export interface WrapMerchant {
  name: string
  visits: number
  amount: number
}

export interface WrapPurchase {
  name: string
  amount: number
  date: string
  categoryName: string | null
}

export interface WrapDay {
  date: string
  amount: number
  /** Before the first transaction on record, or still to come: drawn blank, not as a no-spend day. */
  hasData: boolean
}

export interface YearWrapData {
  year: number
  /** The last day counted: today, or Dec 31 once the year is over. */
  through: string
  spent: number
  income: number
  /** What was kept of what came in, 0–1, or null when nothing came in or more went out. */
  keptShare: number | null
  purchases: number
  perDay: number
  categories: WrapCategory[]
  topCategory: WrapCategory | null
  favourite: (WrapMerchant & {
    topWeekday: string | null
    /** The icon of the category most of its visits fell in, for what floats behind the card. */
    icon: string | null
    /** Most of its visits were coffee-shop purchases, by Plaid's own category. */
    coffee: boolean
    runnersUp: WrapMerchant[]
  }) | null
  mostExpensive: (WrapPurchase & { isBiggestDay: boolean; runnersUp: WrapPurchase[] }) | null
  /** Jan–Dec; null for a month that hasn't started or has no data. */
  months: (number | null)[]
  biggestMonth: { month: number; amount: number } | null
  quietestMonth: { month: number; amount: number } | null
  days: WrapDay[]
  streak: { days: number; start: string; end: string } | null
  biggestDay: { date: string; amount: number } | null
  lastYear: {
    spent: number
    /** This year against the same stretch of last year: −0.12 is 12% less. */
    change: number
    changes: { name: string; color: string; icon: string | null; change: number }[]
  } | null
  /**
   * Spending by the account it went on, largest first: which card did the work. Purchases with no
   * account (some manual entries) are left out, so the shares are of what can be put on a card.
   */
  accounts: { accountId: string; amount: number; purchases: number; share: number }[]
  /** Coffee-shop purchases, by Plaid's own category. */
  coffeeVisits: number
  /** Share of spending that fell on a Saturday or Sunday, 0–1. */
  weekendShare: number
}

const COFFEE = 'FOOD_AND_DRINK_COFFEE'
const CARD_PAYMENT = 'LOAN_PAYMENTS_CREDIT_CARD_PAYMENT'
/** Money sent to a person through an app: a share of dinner or the rent, so it stays spending. */
const PEER_APP = /\b(venmo|zelle|cash ?app|paypal|apple cash)\b/i

/**
 * Money the recap leaves out on top of the app's own exclusions: a card payment or an outbound
 * transfer that pairing never matched to its other side. The monthly totals keep those counted on
 * purpose (an unlinked card's payment is the only sign of what was bought on it), but over a whole
 * year they swamp everything else — paying the cards from checking reads as checking being the
 * go-to card, and one big move to savings as the year's biggest category. The recap is about
 * purchases, and neither of these is one.
 *
 * Payments to people through Venmo, Zelle and the like stay in. So does a row the user moved to a
 * category of their own: that's them saying what it was.
 */
export function isUnpairedMovement(item: FeedItem, categoryById: Map<string, Category>): boolean {
  const category = item.categoryId ? categoryById.get(item.categoryId) : undefined
  if (category && !category.isDefault) return false
  if (item.pfcDetailed === CARD_PAYMENT) return !category || category.name === 'Payments'
  const transferOut = category ? category.name === 'Transfers Out' : item.pfcDetailed?.startsWith('TRANSFER_OUT_') === true
  if (!transferOut) return false
  if (item.pfcDetailed === 'TRANSFER_OUT_TRANSFER_OUT_FROM_APPS') return false
  return !PEER_APP.test(`${item.merchantName} ${item.plaidName ?? ''}`)
}
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
/** Too small a base and the percentage is noise ("+400%" on $20). */
const MIN_COMPARABLE = 100

/** Which year a recap covers: the one ending, and through January still the one just ended. */
export function wrapYear(today: Date): number {
  return today.getMonth() === 0 ? today.getFullYear() - 1 : today.getFullYear()
}

export function isoDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function parse(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number)
  return new Date(y, m - 1, d)
}

function addDays(dateKey: string, days: number): string {
  const date = parse(dateKey)
  date.setDate(date.getDate() + days)
  return isoDate(date)
}

/** What a row adds to spending, by the totals' own rule: its net, when it counts and is money out. */
export function spendOf(item: FeedItem): number {
  if (!countsTowardTotals(item)) return 0
  const net = item.netAmount ?? item.amount
  return net > 0 ? net : 0
}

/**
 * Bills and rent are left out of "most expensive purchase": rent would win every year for most
 * people, which says nothing. Default categories can't be renamed, so the name is a stable key.
 */
function isBill(item: FeedItem, categoryById: Map<string, Category>): boolean {
  if (item.pfcDetailed?.startsWith('RENT_AND_UTILITIES')) return true
  const category = item.categoryId ? categoryById.get(item.categoryId) : undefined
  return category?.isDefault === true && category.name === 'Bills & Utilities'
}

function merchantKey(item: FeedItem): string {
  return item.merchantName.trim().toLowerCase()
}

export function computeYearWrap(input: {
  feed: FeedItem[]
  categoryById: Map<string, Category>
  year: number
  today: Date
}): YearWrapData {
  const { feed, categoryById, year, today } = input
  const yearStart = `${year}-01-01`
  const yearEnd = `${year}-12-31`
  const todayKey = isoDate(today)
  const through = todayKey < yearEnd ? todayKey : yearEnd

  // The first day there's anything on record. Days before it aren't "no spending", they're unknown.
  let dataStart = through
  // And the last: past it, quiet days are as likely a bank that stopped syncing as a frugal week.
  let dataEnd = ''
  for (const item of feed) {
    if (item.date < dataStart) dataStart = item.date
    if (item.date > dataEnd && item.date <= through) dataEnd = item.date
  }
  const countedFrom = dataStart > yearStart ? dataStart : yearStart

  const yearFeed = feed.filter((i) => i.date >= yearStart && i.date <= through && !isUnpairedMovement(i, categoryById))
  const totals = aggregateMonth(yearFeed)
  const spent = totals.totalExpense
  const income = totals.totalIncome
  const keptShare = income > 0 && income > spent ? (income - spent) / income : null

  const purchases = yearFeed.filter((i) => spendOf(i) > 0)
  const dayCount = Math.max(1, Math.round((parse(through).getTime() - parse(countedFrom).getTime()) / 86_400_000) + 1)

  // Categories, largest first.
  const categories: WrapCategory[] = [...totals.spendByCategory]
    .map(([id, amount]) => {
      const category = categoryById.get(id)
      return {
        id,
        name: category?.name ?? 'Other',
        color: category?.color ?? '#71717A',
        icon: category?.icon ?? null,
        amount,
        share: spent > 0 ? amount / spent : 0,
      }
    })
    .sort((a, b) => b.amount - a.amount)

  // Places, by how often rather than how much: the coffee shop beats the one big flight.
  const byMerchant = new Map<string, WrapMerchant & { weekdays: number[]; categories: Map<string, number>; coffee: number }>()
  for (const item of purchases) {
    const key = merchantKey(item)
    if (!key) continue
    const entry = byMerchant.get(key) ?? { name: item.merchantName.trim(), visits: 0, amount: 0, weekdays: [0, 0, 0, 0, 0, 0, 0], categories: new Map<string, number>(), coffee: 0 }
    entry.visits += 1
    if (item.pfcDetailed === COFFEE) entry.coffee += 1
    if (item.categoryId) entry.categories.set(item.categoryId, (entry.categories.get(item.categoryId) ?? 0) + 1)
    entry.amount += spendOf(item)
    entry.weekdays[parse(item.date).getDay()] += 1
    byMerchant.set(key, entry)
  }
  const merchants = [...byMerchant.values()].sort((a, b) => b.visits - a.visits || b.amount - a.amount)
  const top = merchants[0]
  const favourite =
    top && top.visits >= 3
      ? {
          name: top.name,
          visits: top.visits,
          amount: round2(top.amount),
          topWeekday: mostCommonWeekday(top.weekdays, top.visits),
          coffee: top.coffee * 2 > top.visits,
          icon: categoryById.get([...top.categories].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '')?.icon ?? null,
          runnersUp: merchants.slice(1, 4).map(({ name, visits, amount }) => ({ name, visits, amount: round2(amount) })),
        }
      : null

  // Days: every day of the year, for the heatmap, the streak and the biggest day.
  const spendByDay = new Map<string, number>()
  for (const item of purchases) spendByDay.set(item.date, (spendByDay.get(item.date) ?? 0) + spendOf(item))
  const days: WrapDay[] = []
  for (let key = yearStart; key <= yearEnd; key = addDays(key, 1)) {
    days.push({ date: key, amount: round2(spendByDay.get(key) ?? 0), hasData: key >= countedFrom && key <= through })
  }
  const biggest = days.reduce<WrapDay | null>((best, d) => (d.amount > (best?.amount ?? 0) ? d : best), null)
  const biggestDay = biggest ? { date: biggest.date, amount: biggest.amount } : null
  const streak = longestNoSpendStreak(days.filter((d) => d.hasData && d.date < through && d.date <= dataEnd))

  // The single most expensive purchase, bills and rent aside.
  const ranked = purchases
    .filter((i) => !isBill(i, categoryById))
    .map((i) => ({
      name: i.merchantName.trim(),
      amount: round2(spendOf(i)),
      date: i.date,
      categoryName: i.categoryId ? categoryById.get(i.categoryId)?.name ?? null : null,
    }))
    .sort((a, b) => b.amount - a.amount)
  const mostExpensive = ranked[0]
    ? { ...ranked[0], isBiggestDay: biggestDay?.date === ranked[0].date, runnersUp: ranked.slice(1, 3) }
    : null

  // Months. The current one is left out of best/quietest until it's nearly over, or a December
  // opened on the 5th would always be "the quietest".
  const months: (number | null)[] = Array.from({ length: 12 }, (_, m) => {
    const first = `${year}-${String(m + 1).padStart(2, '0')}-01`
    if (first > through) return null
    if (addDays(addMonths(first, 1), -1) < countedFrom) return null
    let total = 0
    for (const [key, amount] of spendByDay) if (key.startsWith(first.slice(0, 7))) total += amount
    return round2(total)
  })
  const comparable = months
    .map((amount, month) => ({ month, amount }))
    .filter((m): m is { month: number; amount: number } => {
      if (m.amount === null || m.amount <= 0) return false
      const last = addDays(addMonths(`${year}-${String(m.month + 1).padStart(2, '0')}-01`, 1), -1)
      return last <= addDays(through, 3)
    })
  const biggestMonth = comparable.length ? comparable.reduce((a, b) => (b.amount > a.amount ? b : a)) : null
  const quietestMonth = comparable.length > 1 ? comparable.reduce((a, b) => (b.amount < a.amount ? b : a)) : null

  const byAccount = new Map<string, { amount: number; purchases: number }>()
  for (const item of purchases) {
    if (!item.accountId) continue
    const entry = byAccount.get(item.accountId) ?? { amount: 0, purchases: 0 }
    entry.amount += spendOf(item)
    entry.purchases += 1
    byAccount.set(item.accountId, entry)
  }
  const onAccounts = [...byAccount.values()].reduce((sum, a) => sum + a.amount, 0)
  const accounts = [...byAccount]
    .map(([accountId, a]) => ({ accountId, amount: round2(a.amount), purchases: a.purchases, share: onAccounts > 0 ? a.amount / onAccounts : 0 }))
    .sort((a, b) => b.amount - a.amount)

  const coffeeVisits = purchases.filter((i) => i.pfcDetailed === COFFEE).length
  let weekendSpend = 0
  for (const item of purchases) {
    const weekday = parse(item.date).getDay()
    if (weekday === 0 || weekday === 6) weekendSpend += spendOf(item)
  }

  return {
    year,
    through,
    spent: round2(spent),
    income: round2(income),
    keptShare,
    purchases: purchases.length,
    perDay: round2(spent / dayCount),
    categories: categories.slice(0, 5),
    topCategory: categories[0] ?? null,
    favourite,
    mostExpensive,
    months,
    biggestMonth,
    quietestMonth,
    days,
    streak,
    biggestDay,
    lastYear: compareWithLastYear({ feed, categoryById, year, through, dataStart, spent, spendByCategory: totals.spendByCategory }),
    accounts,
    coffeeVisits,
    weekendShare: spent > 0 ? weekendSpend / spent : 0,
  }
}

/**
 * This year against the same stretch of last year (Jan 1 to the same date), so a recap opened in
 * mid-December isn't comparing eleven and a half months with twelve. Only when last year is on
 * record from its start.
 */
function compareWithLastYear(input: {
  feed: FeedItem[]
  categoryById: Map<string, Category>
  year: number
  through: string
  dataStart: string
  spent: number
  spendByCategory: Map<string, number>
}): YearWrapData['lastYear'] {
  const { feed, categoryById, year, through, dataStart, spent, spendByCategory } = input
  const start = `${year - 1}-01-01`
  if (dataStart > `${year - 1}-01-15`) return null
  const end = `${year - 1}${through.slice(4)}`
  const previous = aggregateMonth(feed.filter((i) => i.date >= start && i.date <= end && !isUnpairedMovement(i, categoryById)))
  if (previous.totalExpense < MIN_COMPARABLE) return null

  const ids = new Set([...spendByCategory.keys(), ...previous.spendByCategory.keys()])
  const changes = [...ids]
    .map((id) => ({ id, now: spendByCategory.get(id) ?? 0, before: previous.spendByCategory.get(id) ?? 0 }))
    .filter((c) => c.before >= MIN_COMPARABLE)
    .sort((a, b) => Math.abs(b.now - b.before) - Math.abs(a.now - a.before))
    .slice(0, 3)
    .map((c) => {
      const category = categoryById.get(c.id)
      return { name: category?.name ?? 'Other', color: category?.color ?? '#71717A', icon: category?.icon ?? null, change: (c.now - c.before) / c.before }
    })

  return { spent: round2(previous.totalExpense), change: (spent - previous.totalExpense) / previous.totalExpense, changes }
}

/** The longest run of consecutive days with no spending at all. Null under two days: not a streak. */
export function longestNoSpendStreak(days: WrapDay[]): YearWrapData['streak'] {
  let best: YearWrapData['streak'] = null
  let runStart = ''
  let runLength = 0
  let previous: string | null = null
  for (const day of days) {
    if (day.amount === 0) {
      const continues = runLength > 0 && previous !== null && addDays(previous, 1) === day.date
      if (!continues) {
        runStart = day.date
        runLength = 0
      }
      runLength += 1
      if (!best || runLength > best.days) best = { days: runLength, start: runStart, end: day.date }
    } else {
      runLength = 0
    }
    previous = day.date
  }
  return best && best.days >= 2 ? best : null
}

function mostCommonWeekday(counts: number[], visits: number): string | null {
  let best = 0
  for (let d = 1; d < 7; d++) if (counts[d] > counts[best]) best = d
  // Only worth saying when one day clearly leads: a quarter of visits beats the 1-in-7 baseline.
  return counts[best] / visits >= 0.25 ? WEEKDAYS[best] : null
}

function addMonths(dateKey: string, months: number): string {
  const date = parse(dateKey)
  date.setMonth(date.getMonth() + months)
  return isoDate(date)
}

function round2(n: number): number {
  return Math.round(n * 100) / 100
}

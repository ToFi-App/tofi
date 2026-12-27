import type { PlaidTransaction, Transfer } from '@/types/domain'
import { SAMPLE_TODAY } from './today'
import { addDays, dayIn, daysFrom, isWeekend, weekday } from './dates'
import { BROKERAGE, CARD, CHECKING, ROTH, SAVINGS, demoId } from './ids'
import { MERCHANTS, type Merchant } from './merchants'
import { cents, createRandom } from './random'

/** How far back the bank history goes: the two years Plaid serves. */
export const HISTORY_MONTHS = 23

/** Monthly deposits into each investment account: the checking side here, the other in investments.ts. */
export const CONTRIBUTIONS = [
  { accountId: BROKERAGE, amount: 500, day: 9 },
  { accountId: ROTH, amount: 300, day: 11 },
] as const

/** The id of the investment-side row of a contribution. */
export function contributionId(accountId: string, monthsAgo: number): string {
  return `demo-contribution-${accountId}-${monthsAgo}`
}

const OPENING = { [CHECKING]: 4120.55, [SAVINGS]: 6400, [CARD]: 0 }

type Named = keyof typeof MERCHANTS

/** One-off purchases that give the months their own shape. `tag` names the ones a group uses. */
const EVENTS: Array<{ on: string; merchant: Named; amount: number; tag?: string }> = [
  // This month: a weekend away with friends, things for the living room, and a dinner split with friends.
  { on: dayIn(1, 14), merchant: 'airline', amount: 238.4, tag: 'trip' },
  { on: dayIn(0, 5), merchant: 'hotel', amount: 364.2, tag: 'trip' },
  { on: dayIn(0, 5), merchant: 'grill', amount: 71.35, tag: 'trip' },
  { on: dayIn(0, 6), merchant: 'bakery', amount: 13.8, tag: 'trip' },
  { on: dayIn(0, 6), merchant: 'bikes', amount: 46, tag: 'trip' },
  { on: dayIn(0, 7), merchant: 'museum', amount: 32, tag: 'trip' },
  { on: dayIn(0, 3), merchant: 'furniture', amount: 129, tag: 'livingRoom' },
  { on: dayIn(0, 13), merchant: 'hardware', amount: 38.62, tag: 'livingRoom' },
  { on: dayIn(0, 12), merchant: 'noodles', amount: 142.8 },
  { on: dayIn(0, 10), merchant: 'clothes', amount: 64.5 },
  { on: SAMPLE_TODAY, merchant: 'coffee', amount: 5.25 },
  // Earlier months.
  { on: dayIn(1, 9), merchant: 'electronics', amount: 389 },
  { on: dayIn(2, 11), merchant: 'gifts', amount: 58.25, tag: 'birthday' },
  { on: dayIn(2, 12), merchant: 'grill', amount: 118.6, tag: 'birthday' },
  { on: dayIn(2, 23), merchant: 'dentist', amount: 85 },
  { on: dayIn(4, 7), merchant: 'electronics', amount: 349 },
  { on: dayIn(5, 17), merchant: 'concert', amount: 124 },
  { on: dayIn(6, 6), merchant: 'gifts', amount: 146.7 },
  { on: dayIn(6, 13), merchant: 'goods', amount: 172.35 },
  { on: dayIn(6, 20), merchant: 'airline', amount: 312.8 },
  { on: dayIn(8, 18), merchant: 'dentist', amount: 85 },
  { on: dayIn(10, 9), merchant: 'hotel', amount: 418 },
  { on: dayIn(10, 10), merchant: 'grill', amount: 84.15 },
  { on: dayIn(13, 21), merchant: 'furniture', amount: 420 },
  { on: dayIn(18, 14), merchant: 'gifts', amount: 131.2 },
  { on: dayIn(18, 19), merchant: 'airline', amount: 289.6 },
]

/** What two friends sent back: a third each of the weekend's hotel, then of the dinner. `for` is the event it pays back. */
const PAYBACKS: Array<{ on: string; from: string; for: Named; amount: number }> = [
  { on: dayIn(0, 8), from: 'Jordan', for: 'hotel', amount: 121.4 },
  { on: dayIn(0, 8), from: 'Priya', for: 'hotel', amount: 121.4 },
  { on: dayIn(0, 13), from: 'Jordan', for: 'noodles', amount: 47.6 },
  { on: dayIn(0, 13), from: 'Priya', for: 'noodles', amount: 47.6 },
]

/** Two years of one person's bank and card activity, ending today, with the balances it adds up to. */
export function createSpending() {
  const random = createRandom(20)
  const transactions: PlaidTransaction[] = []
  const transfers: Transfer[] = []
  const tagged: Record<string, string[]> = {}
  const lastEvent: Partial<Record<Named, string>> = {}
  const balance: Record<string, number> = { ...OPENING }

  function add(accountId: string, day: string, amount: number, merchant: Pick<Merchant, 'name' | 'pfc'>): string {
    const id = `demo-txn-${String(transactions.length + 1).padStart(5, '0')}`
    const posted = addDays(day, 1)
    // Today's purchases haven't settled, so they show as pending like a real bank's.
    const pending = posted > SAMPLE_TODAY
    // Plaid's sign on both: positive is money out, which lowers a bank balance and raises a card's.
    balance[accountId] += accountId === CARD ? amount : -amount
    transactions.push({
      transaction_id: id,
      account_id: accountId,
      amount,
      date: pending ? day : posted,
      authorized_date: day,
      name: merchant.name,
      merchant_name: merchant.name,
      pending,
      pending_transaction_id: null,
      iso_currency_code: 'USD',
      personal_finance_category: {
        primary: PRIMARIES.find((p) => merchant.pfc.startsWith(p))!,
        detailed: merchant.pfc,
        confidence_level: 'VERY_HIGH',
      },
    } as PlaidTransaction)
    return id
  }

  function link(kind: Transfer['kind'], source: Transfer['source'], expense: string, income: string, amount: number) {
    transfers.push({
      id: demoId(5, transfers.length + 1),
      kind,
      source,
      expensePlaidTransactionId: expense,
      expenseManualTransactionId: null,
      incomePlaidTransactionId: income,
      incomeManualTransactionId: null,
      amount: amount.toFixed(2),
      note: null,
    })
  }

  const start = dayIn(HISTORY_MONTHS, 1)
  const away = new Set(daysFrom(dayIn(0, 5), dayIn(0, 7)))
  let statement = 0
  let monthsAgo = HISTORY_MONTHS

  for (const day of daysFrom(start)) {
    const date = Number(day.slice(8))
    const week = weekday(day)
    const buy = (merchant: Named, amount: number) => add(CARD, day, amount, MERCHANTS[merchant])

    // Money in, and the bills.
    if (date === 1 || date === 15) add(CHECKING, day, -2480, MERCHANTS.employer)
    if (date === 1) {
      statement = cents(balance[CARD])
      add(SAVINGS, day, -cents((balance[SAVINGS] * 0.038) / 12), MERCHANTS.interest)
      add(CHECKING, day, 1650, MERCHANTS.rent)
    }
    if (date === 2) buy('transit', 90)
    if (date === 3) buy('gym', 39)
    if (date === 4) {
      const out = add(CHECKING, day, 700, { name: 'Transfer to Savings', pfc: 'TRANSFER_OUT_ACCOUNT_TRANSFER' })
      const into = add(SAVINGS, day, -700, { name: 'Transfer from Checking', pfc: 'TRANSFER_IN_ACCOUNT_TRANSFER' })
      link('account_transfer', 'auto', out, into, 700)
    }
    if (date === 5) buy('streaming', 15.99)
    if (date === 8) add(CHECKING, day, random.money(58, 112), MERCHANTS.electric)
    if (date === 8) buy('music', 10.99)
    if (date === 12) add(CHECKING, day, 60, MERCHANTS.internet)
    if (date === 15) buy('phone', 45)
    if (date === 20) add(CHECKING, day, 96, MERCHANTS.insurance)
    if (date === 14 && monthsAgo % 2 === 1) buy('salon', 52)
    for (const c of CONTRIBUTIONS) {
      if (date !== c.day) continue
      const out = add(CHECKING, day, c.amount, {
        name: 'Transfer to Northlight Invest',
        pfc: 'TRANSFER_OUT_INVESTMENT_AND_RETIREMENT_FUNDS',
      })
      link('account_transfer', 'auto', out, contributionId(c.accountId, monthsAgo), c.amount)
    }
    if (date === 16 && statement > 0) {
      const out = add(CHECKING, day, statement, { name: 'Marlowe Card Payment', pfc: 'LOAN_PAYMENTS_CREDIT_CARD_PAYMENT' })
      const into = add(CARD, day, -statement, { name: 'Payment Received', pfc: 'LOAN_PAYMENTS_CREDIT_CARD_PAYMENT' })
      link('credit_card_payment', 'auto', out, into, statement)
    }

    for (const event of EVENTS) {
      if (event.on !== day) continue
      const id = buy(event.merchant, event.amount)
      lastEvent[event.merchant] = id
      if (event.tag) (tagged[event.tag] ??= []).push(id)
    }
    for (const payback of PAYBACKS) {
      if (payback.on !== day) continue
      const id = add(CHECKING, day, -payback.amount, {
        name: `Payment from ${payback.from}`,
        pfc: 'TRANSFER_IN_TRANSFER_IN_FROM_APPS',
      })
      link('reimbursement', 'manual', lastEvent[payback.for]!, id, payback.amount)
    }

    // Everyday spending, except while away.
    if (!away.has(day)) {
      if (!isWeekend(day) && random.chance(0.42)) buy(random.pick(['coffee', 'coffeeCart']), random.money(4.25, 7.5))
      if (!isWeekend(day) && random.chance(0.2)) buy(random.pick(['salad', 'tacos']), random.money(11, 16.5))
      if (week === 0) buy('market', random.money(58, 94))
      if (week === 3 && random.chance(0.6)) buy('pantry', random.money(14, 36))
      if (week === 6 && random.chance(0.75)) buy(random.pick(['noodles', 'tacos', 'diner']), random.money(24, 58))
      if (week === 2 && random.chance(0.35)) buy('delivery', random.money(21, 36))
      if (week >= 5 && random.chance(0.35)) buy('rideshare', random.money(11, 24))
      if (random.chance(0.055)) buy(random.pick(['goods', 'clothes', 'goods', 'books']), random.money(16, 78))
      if (random.chance(0.025)) buy('pharmacy', random.money(8, 29))
      if (random.chance(0.03)) buy('cinema', random.money(14, 32))
    }

    if (addDays(day, 1).endsWith('-01')) monthsAgo -= 1
  }

  return { transactions, transfers, tagged, balance }
}

const PRIMARIES = [
  'FOOD_AND_DRINK', 'TRANSPORTATION', 'TRAVEL', 'ENTERTAINMENT', 'GENERAL_MERCHANDISE', 'RENT_AND_UTILITIES', 'MEDICAL',
  'PERSONAL_CARE', 'HOME_IMPROVEMENT', 'GENERAL_SERVICES', 'INCOME', 'TRANSFER_IN', 'TRANSFER_OUT', 'LOAN_PAYMENTS',
]

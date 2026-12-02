import { describe, expect, it } from 'vitest'
import { computeYearWrap, isPaymentOrTransfer, longestNoSpendStreak, wrapYear } from './computeYearWrap'
import type { FeedItem } from '@/lib/transactions/resolveFeed'
import type { Category } from '@/types/domain'

function item(id: string, amount: number, date: string, extra: Partial<FeedItem> = {}): FeedItem {
  return {
    id,
    source: 'plaid',
    amount,
    date,
    postedDate: date,
    merchantName: id,
    categoryId: null,
    subcategoryId: null,
    categorySource: 'uncategorized',
    confidenceLevel: null,
    pfcDetailed: null,
    accountId: 'checking',
    pending: false,
    note: null,
    reimbursedAmount: null,
    netAmount: null,
    isReimbursementIncome: false,
    reimbursementCategoryId: null,
    reimbursementCategoryIds: [],
    transferId: null,
    transferKind: null,
    transferRole: null,
    transferSource: null,
    isBrokerageCashAccount: false,
    isSweptOutflow: false,
    hasCrossAccountCounterpart: false,
    links: [],
    ...extra,
  } as FeedItem
}

function category(id: string, name: string, color = '#F97316'): Category {
  return { id, name, color, icon: id, isDefault: true } as Category
}

const food = category('food', 'Food & Drink')
const shopping = category('shop', 'Shopping', '#EAB308')
const bills = category('bills', 'Bills & Utilities', '#6B7280')
const categoryById = new Map([food, shopping, bills].map((c) => [c.id, c]))
const today = new Date(2026, 11, 20) // Dec 20, 2026

describe('wrapYear', () => {
  it('covers the year ending, and in January the one just ended', () => {
    expect(wrapYear(new Date(2026, 11, 20))).toBe(2026)
    expect(wrapYear(new Date(2027, 0, 10))).toBe(2026)
    expect(wrapYear(new Date(2027, 1, 1))).toBe(2027)
  })
})

describe('computeYearWrap', () => {
  it('counts spending by the totals rules: transfers and pending out, reimbursed expenses net', () => {
    const feed = [
      item('start', 1, '2026-01-01'),
      item('cafe', 10, '2026-03-01', { categoryId: 'food' }),
      item('transfer', 5000, '2026-03-02', { transferId: 't', transferKind: 'internal_transfer' as FeedItem['transferKind'], transferRole: 'expense' as FeedItem['transferRole'] }),
      item('pending', 99, '2026-03-03', { pending: true }),
      item('dinner', 100, '2026-03-04', { categoryId: 'food', reimbursedAmount: 60, netAmount: 40 }),
      item('paycheck', -2000, '2026-03-05'),
    ]
    const wrap = computeYearWrap({ feed, categoryById, year: 2026, today })
    expect(wrap.spent).toBe(51)
    expect(wrap.income).toBe(2000)
    expect(wrap.purchases).toBe(3)
    expect(wrap.keptShare).toBeCloseTo((2000 - 51) / 2000)
    expect(wrap.topCategory?.name).toBe('Food & Drink')
    expect(wrap.topCategory?.amount).toBe(50)
  })

  it('leaves out last year and anything after today', () => {
    const feed = [item('old', 500, '2025-06-01'), item('now', 20, '2026-06-01'), item('future', 900, '2026-12-25')]
    expect(computeYearWrap({ feed, categoryById, year: 2026, today }).spent).toBe(20)
  })

  it('picks the favourite place by visits, not by amount', () => {
    const feed = [
      ...Array.from({ length: 5 }, (_, i) => item(`c${i}`, 6, `2026-02-0${i + 1}`, { merchantName: 'Cafe Bonjour', categoryId: i < 4 ? 'food' : 'shop', pfcDetailed: 'FOOD_AND_DRINK_COFFEE' })),
      item('flight', 480, '2026-02-10', { merchantName: 'Delta' }),
    ]
    const wrap = computeYearWrap({ feed, categoryById, year: 2026, today })
    expect(wrap.favourite).toMatchObject({ name: 'Cafe Bonjour', visits: 5, amount: 30, icon: 'food', coffee: true })
  })

  it('leaves bills and rent out of the most expensive purchase', () => {
    const feed = [
      item('rent', 2000, '2026-04-01', { categoryId: 'bills' }),
      item('rent2', 2000, '2026-05-01', { pfcDetailed: 'RENT_AND_UTILITIES_RENT' }),
      item('Best Buy', 540, '2026-06-14', { categoryId: 'shop' }),
      item('coffee', 5, '2026-06-14'),
      item('Airbnb', 412, '2026-02-06'),
    ]
    const wrap = computeYearWrap({ feed, categoryById, year: 2026, today })
    expect(wrap.mostExpensive).toMatchObject({ name: 'Best Buy', amount: 540, categoryName: 'Shopping' })
    expect(wrap.mostExpensive?.runnersUp.map((r) => r.name)).toEqual(['Airbnb', 'coffee'])
    // Rent made other days bigger, so this one isn't the biggest day.
    expect(wrap.mostExpensive?.isBiggestDay).toBe(false)
  })

  it("doesn't count days before the first transaction as no-spend days", () => {
    const feed = [item('a', 10, '2026-09-01'), item('b', 10, '2026-09-05')]
    const wrap = computeYearWrap({ feed, categoryById, year: 2026, today })
    expect(wrap.days.find((d) => d.date === '2026-03-01')?.hasData).toBe(false)
    expect(wrap.streak).toEqual({ days: 3, start: '2026-09-02', end: '2026-09-04' })
  })

  it('compares with the same stretch of last year, only when last year is on record from its start', () => {
    const feed = [
      item('a', 200, '2025-01-03', { categoryId: 'food' }),
      item('b', 800, '2025-12-24', { categoryId: 'food' }), // after Dec 20: not the same stretch
      item('c', 150, '2026-03-01', { categoryId: 'food' }),
    ]
    const wrap = computeYearWrap({ feed, categoryById, year: 2026, today })
    expect(wrap.lastYear?.spent).toBe(200)
    expect(wrap.lastYear?.change).toBeCloseTo(-0.25)
    expect(wrap.lastYear?.changes[0]).toMatchObject({ name: 'Food & Drink' })
    expect(computeYearWrap({ feed: feed.slice(2), categoryById, year: 2026, today }).lastYear).toBeNull()
  })

  it('leaves the current, unfinished month out of the quietest month', () => {
    const feed = [item('jan', 900, '2026-01-10'), item('feb', 300, '2026-02-10'), item('dec', 5, '2026-12-02')]
    const wrap = computeYearWrap({ feed, categoryById, year: 2026, today })
    expect(wrap.quietestMonth).toEqual({ month: 1, amount: 300 })
    expect(wrap.biggestMonth).toEqual({ month: 0, amount: 900 })
    expect(wrap.months[11]).toBe(5)
  })
})

describe('accounts', () => {
  it('ranks the cards by what was spent on them, with each one’s share', () => {
    const feed = [
      item('a', 60, '2026-03-01', { accountId: 'discover' }),
      item('b', 40, '2026-03-02', { accountId: 'discover' }),
      item('c', 50, '2026-03-03', { accountId: 'chase' }),
      item('d', 999, '2026-03-04', { accountId: 'chase', transferId: 't', transferKind: 'credit_card_payment' as FeedItem['transferKind'], transferRole: 'expense' as FeedItem['transferRole'] }),
      item('e', 25, '2026-03-05', { accountId: null }),
    ]
    const wrap = computeYearWrap({ feed, categoryById, year: 2026, today })
    expect(wrap.accounts.map((a) => [a.accountId, a.amount, a.purchases])).toEqual([['discover', 100, 2], ['chase', 50, 1]])
    expect(wrap.accounts[0].share).toBeCloseTo(2 / 3)
  })
})

describe('isPaymentOrTransfer', () => {
  const payments = category('payments', 'Payments')
  const transfersOut = category('out', 'Transfers Out')
  const rent = { ...category('rent', 'Rent'), isDefault: false }
  const cats = new Map([payments, transfersOut, rent, food].map((c) => [c.id, c]))

  it('picks out payments and transfers out by their category', () => {
    expect(isPaymentOrTransfer(item('autopay', 900, '2026-03-01', { pfcDetailed: 'LOAN_PAYMENTS_CREDIT_CARD_PAYMENT', categoryId: 'payments' }), cats)).toBe(true)
    expect(isPaymentOrTransfer(item('student loan', 300, '2026-03-01', { pfcDetailed: 'LOAN_PAYMENTS_STUDENT_LOAN_PAYMENT', categoryId: 'payments' }), cats)).toBe(true)
    expect(isPaymentOrTransfer(item('to savings', 5000, '2026-03-01', { pfcDetailed: 'TRANSFER_OUT_SAVINGS', categoryId: 'out' }), cats)).toBe(true)
    expect(isPaymentOrTransfer(item('Zelle to Sam', 40, '2026-03-01', { pfcDetailed: 'TRANSFER_OUT_ACCOUNT_TRANSFER', categoryId: 'out' }), cats)).toBe(true)
  })

  it('falls back on Plaid’s code for uncategorized rows', () => {
    expect(isPaymentOrTransfer(item('wire', 5000, '2026-03-01', { pfcDetailed: 'TRANSFER_OUT_WIRE' }), cats)).toBe(true)
    expect(isPaymentOrTransfer(item('cafe', 5, '2026-03-01', { pfcDetailed: 'FOOD_AND_DRINK_COFFEE' }), cats)).toBe(false)
  })

  it('counts a row the user filed somewhere else as what they said it was', () => {
    expect(isPaymentOrTransfer(item('landlord', 2000, '2026-03-01', { pfcDetailed: 'TRANSFER_OUT_ACCOUNT_TRANSFER', categoryId: 'rent' }), cats)).toBe(false)
    expect(isPaymentOrTransfer(item('cafe', 5, '2026-03-01', { pfcDetailed: 'TRANSFER_OUT_ACCOUNT_TRANSFER', categoryId: 'food' }), cats)).toBe(false)
  })

  it('leaves them out of the go-to card, but not out of the total', () => {
    const feed = [
      item('a', 60, '2026-03-01', { accountId: 'amex' }),
      item('autopay', 2000, '2026-03-02', { accountId: 'checking', pfcDetailed: 'LOAN_PAYMENTS_CREDIT_CARD_PAYMENT', categoryId: 'payments' }),
      item('to savings', 500, '2026-03-03', { accountId: 'checking', pfcDetailed: 'TRANSFER_OUT_SAVINGS', categoryId: 'out' }),
      item('debit lunch', 40, '2026-03-04', { accountId: 'checking', categoryId: 'food' }),
    ]
    const wrap = computeYearWrap({ feed, categoryById: cats, year: 2026, today })
    expect(wrap.spent).toBe(2600)
    expect(wrap.accounts.map((a) => [a.accountId, a.amount, a.purchases])).toEqual([['amex', 60, 1], ['checking', 40, 1]])
    expect(wrap.accounts[0].share).toBeCloseTo(0.6)
  })
})

describe('longestNoSpendStreak', () => {
  const day = (date: string, amount: number) => ({ date, amount, hasData: true })
  it('finds the longest run of consecutive zero days', () => {
    expect(
      longestNoSpendStreak([day('2026-04-10', 5), day('2026-04-11', 0), day('2026-04-12', 0), day('2026-04-13', 9), day('2026-04-14', 0), day('2026-04-15', 0), day('2026-04-16', 0)]),
    ).toEqual({ days: 3, start: '2026-04-14', end: '2026-04-16' })
  })
  it('returns null for a single quiet day', () => {
    expect(longestNoSpendStreak([day('2026-04-10', 5), day('2026-04-11', 0), day('2026-04-12', 3)])).toBeNull()
  })
})

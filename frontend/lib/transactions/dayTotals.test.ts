import { describe, expect, it } from 'vitest'
import { dayTotals, dayTransferTotals } from './dayTotals'
import type { FeedItem } from './resolveFeed'

function item(overrides: Partial<FeedItem> & { id: string }): FeedItem {
  return {
    source: 'plaid',
    amount: 0,
    date: '2026-07-10',
    merchantName: 'x',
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
    ...overrides,
    // Tracks `date`: these cases care about the display/bucketing date, and letting the
    // two drift would quietly change what any proximity assertion means.
    postedDate: overrides.postedDate ?? overrides.date ?? '2026-07-10',
  }
}

describe('dayTotals', () => {
  it('splits a day into income and expense', () => {
    expect(dayTotals([item({ id: 'a', amount: 15.15 }), item({ id: 'b', amount: -40 })])).toEqual({
      income: 40,
      expense: 15.15,
      pendingIncome: 0,
      pendingExpense: 0,
    })
  })

  it('nets a reimbursed expense down to what the user actually paid', () => {
    expect(dayTotals([item({ id: 'a', amount: 100, reimbursedAmount: 60, netAmount: 40 })])).toEqual({
      income: 0,
      expense: 40,
      pendingIncome: 0,
      pendingExpense: 0,
    })
  })

  // The whole point of the split: a day of nothing but excluded rows reads as zero, which is what
  // lets the header render muted rather than claiming spend the greyed rows below it don't have.
  it('returns zero for a day whose only row is an excluded sweep', () => {
    expect(
      dayTotals([item({ id: 'sweep', amount: 286, isBrokerageCashAccount: true, isSweptOutflow: true })]),
    ).toEqual({ income: 0, expense: 0, pendingIncome: 0, pendingExpense: 0 })
  })

  it('leaves out a transfer leg and a reimbursement income leg', () => {
    expect(
      dayTotals([
        item({ id: 'out', amount: 500, transferId: 't1', transferKind: 'account_transfer', transferRole: 'expense' }),
        item({ id: 'reimb', amount: -60, isReimbursementIncome: true }),
        item({ id: 'real', amount: 12 }),
      ]),
    ).toEqual({ income: 0, expense: 12, pendingIncome: 0, pendingExpense: 0 })
  })

  it('returns zero for no rows', () => {
    expect(dayTotals([])).toEqual({ income: 0, expense: 0, pendingIncome: 0, pendingExpense: 0 })
  })

  // A day of nothing but pending charges used to read $0.00 over a list of real spending.
  it('sums pending rows apart from the settled ones', () => {
    expect(
      dayTotals([
        item({ id: 'settled', amount: 45 }),
        item({ id: 'p1', amount: 26.89, pending: true }),
        item({ id: 'p2', amount: 9.49, pending: true }),
        item({ id: 'refund', amount: -20, pending: true }),
      ]),
    ).toEqual({ income: 0, expense: 45, pendingIncome: 20, pendingExpense: 36.38 })
  })

  it('leaves a pending transfer leg out of the pending figure too', () => {
    expect(
      dayTotals([
        item({
          id: 'out',
          amount: 500,
          pending: true,
          transferId: 't1',
          transferKind: 'account_transfer',
          transferRole: 'expense',
        }),
      ]),
    ).toEqual({ income: 0, expense: 0, pendingIncome: 0, pendingExpense: 0 })
  })
})

describe('dayTransferTotals', () => {
  // Stored sign: positive is money out, negative money in.
  const transfer = (id: string, amount: number, extra: Partial<FeedItem> = {}) =>
    item({ id, amount, transferId: `t-${id}`, transferKind: 'account_transfer', ...extra })

  it('adds up transfers that dayTotals leaves out', () => {
    const items = [transfer('a', -500), transfer('b', -400)]
    expect(dayTotals(items).income).toBe(0)
    expect(dayTransferTotals(items)).toEqual({ income: 900, expense: 0, pendingIncome: 0, pendingExpense: 0 })
  })

  it('splits money in from money out', () => {
    expect(dayTransferTotals([transfer('a', -250), transfer('b', 100)])).toEqual({
      income: 250,
      expense: 100,
      pendingIncome: 0,
      pendingExpense: 0,
    })
  })

  it('keeps pending transfers apart from settled ones', () => {
    expect(dayTransferTotals([transfer('a', -300, { pending: true }), transfer('b', -50)])).toEqual({
      income: 50,
      expense: 0,
      pendingIncome: 300,
      pendingExpense: 0,
    })
  })
})

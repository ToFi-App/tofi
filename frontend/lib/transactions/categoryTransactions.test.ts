import { describe, expect, it } from 'vitest'
import { categorySelectionId, categoryTransactions, dailyExpense, parseCategorySelection } from './categoryTransactions'
import { UNCATEGORIZED_ID } from './visualizationData'
import type { FeedItem } from './resolveFeed'

function row(id: string, amount: number, categoryId: string | null, extra: Partial<FeedItem> = {}): FeedItem {
  return {
    id,
    amount,
    categoryId,
    date: '2026-03-10',
    netAmount: null,
    reimbursedAmount: null,
    isReimbursementIncome: false,
    reimbursementCategoryId: null,
    reimbursementCategoryIds: [],
    ...extra,
  } as unknown as FeedItem
}
const ids = (items: FeedItem[]) => items.map((i) => i.id)

describe('categoryTransactions', () => {
  it('splits a category into its spending and its income, newest first', () => {
    const feed = [row('old', 10, 'food'), row('new', 20, 'food', { date: '2026-03-12' }), row('refund', -5, 'food'), row('other', 9, 'fun')]
    expect(ids(categoryTransactions(feed, 'food', 'expense'))).toEqual(['new', 'old'])
    expect(ids(categoryTransactions(feed, 'food', 'income'))).toEqual(['refund'])
  })

  it('lists a payback under the expense it paid back, and keeps an expense paid back in full', () => {
    const feed = [
      row('dinner', 40, 'food', { netAmount: 0, reimbursedAmount: 40 }),
      row('payback', -40, 'income', { isReimbursementIncome: true, reimbursementCategoryId: 'food', reimbursementCategoryIds: ['food'] }),
    ]
    expect(ids(categoryTransactions(feed, 'food', 'expense')).sort()).toEqual(['dinner', 'payback'])
  })

  it('collects rows with no category', () => {
    expect(ids(categoryTransactions([row('a', 5, null), row('b', 5, 'food')], UNCATEGORIZED_ID, 'expense'))).toEqual(['a'])
  })
})

describe('category selection ids', () => {
  it('survive the trip through the address, dashes in the category id included', () => {
    const id = categorySelectionId('income', 'a1-b2-c3')
    expect(parseCategorySelection(id)).toEqual({ mode: 'income', categoryId: 'a1-b2-c3' })
    expect(parseCategorySelection('nonsense')).toBeNull()
  })
})

describe('dailyExpense', () => {
  it('fills every day up to the last, quiet ones with zero', () => {
    const items = [row('a', 5, 'food', { date: '2026-03-01' }), row('b', 7, 'food', { date: '2026-03-03' })]
    const sum = (rows: FeedItem[]) => rows.reduce((total, r) => total + r.amount, 0)
    expect(dailyExpense(items, 4, sum)).toEqual([5, 0, 7, 0])
  })
})

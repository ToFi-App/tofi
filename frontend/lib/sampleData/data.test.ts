import { describe, expect, it } from 'vitest'
import { DEFAULT_PFC_MAPPING } from '../../../backend/src/lib/plaid/pfc'
import { effectiveGroupIdByItemId, summarizeGroup } from '@/lib/groups/groups'
import { buildAccountHistory } from '@/lib/investments/accountHistory'
import { applyTransfers, mergeFeed } from '@/lib/transactions/resolveFeed'
import { applySweepExclusion } from '@/lib/transactions/sweepExclusion'
import { detectTransfers } from '@/lib/transfers/autoMatch'
import { SAMPLE_TODAY } from './today'
import { SEEDED } from './categories'
import { addDays } from './dates'
import { createSampleData } from './index'

const data = createSampleData()
const feed = applySweepExclusion(
  applyTransfers(
    mergeFeed(
      data.transactions,
      data.manualTransactions,
      data.transactionOverrides,
      data.vendorMappings,
      data.plaidCategoryMappings,
      data.accounts,
      data.investments.contributions,
    ),
    data.transfers,
  ),
)

describe('sample data', () => {
  it('is the same on every launch', () => {
    expect(createSampleData()).toEqual(data)
  })

  it('ends today', () => {
    expect(feed[0].date).toBe(SAMPLE_TODAY)
  })

  it('seeds the categories a real account starts with', () => {
    expect(SEEDED).toEqual(
      DEFAULT_PFC_MAPPING.map((e) => [e.tofiCategory, e.primary, e.color, e.icon, e.subcategories]),
    )
  })

  it('puts every purchase in a category', () => {
    expect(feed.filter((item) => !item.categoryId)).toEqual([])
  })

  it('leaves the app no transfers to pair up on screen', () => {
    const { autoApply, suggestions } = detectTransfers({ feed, accounts: data.accounts })
    expect(autoApply).toEqual([])
    expect(suggestions).toEqual([])
  })

  it('links both sides of every transfer', () => {
    const ids = new Set(feed.map((item) => item.id))
    for (const t of data.transfers) {
      expect(ids.has(t.expensePlaidTransactionId!)).toBe(true)
      expect(ids.has(t.incomePlaidTransactionId!)).toBe(true)
    }
  })

  it('nets the dinner down to what friends did not pay back', () => {
    const dinner = feed.find((item) => item.reimbursedAmount !== null)
    expect(dinner?.links).toHaveLength(2)
    expect(dinner!.netAmount).toBeLessThan(dinner!.amount)
  })

  it('has friends paying back part of the trip', () => {
    const feedById = new Map(feed.map((item) => [item.id, item]))
    const trip = summarizeGroup(data.groups[0], effectiveGroupIdByItemId(data.members, feedById), feedById)
    expect(trip.in).toBeGreaterThan(0)
    expect(trip.net).toBeLessThan(0)
  })

  it('never overdraws a bank account', () => {
    for (const account of data.accounts.filter((a) => a.type === 'depository')) {
      let balance = account.balances.current!
      for (const t of data.transactions.filter((t) => t.account_id === account.account_id).reverse()) {
        balance += t.amount
        expect(balance).toBeGreaterThan(0)
      }
    }
  })

  it('has investments that add up all the way back', () => {
    for (const account of data.accounts.filter((a) => a.type === 'investment')) {
      const history = buildAccountHistory({
        holdings: data.investments.holdings[account.account_id],
        activity: data.investments.activity[account.account_id],
        securities: data.investments.securities,
        anchorValue: account.balances.current!,
        closes: data.investments.closes,
        splits: [],
        startDate: addDays(SAMPLE_TODAY, -730),
        today: SAMPLE_TODAY,
      })
      expect(history.incomplete).toBe(false)
      expect(history.flat.count).toBe(0)
      expect(Math.min(...history.points.map((p) => p.value))).toBeGreaterThan(0)
    }
  })
})

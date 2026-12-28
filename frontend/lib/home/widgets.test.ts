import { describe, expect, it } from 'vitest'
import type { FeedItem } from '@/lib/transactions/resolveFeed'
import { gaugePosition, lastDaysSpend, ringSweeps, topShares } from './widgets'

const row = (date: string, amount: number, extra: Partial<FeedItem> = {}) =>
  ({ id: `${date}${amount}`, date, amount, netAmount: null, transferKind: null, transferRole: null, isReimbursementIncome: false, ...extra }) as FeedItem

describe('lastDaysSpend', () => {
  const today = new Date(2026, 5, 18)
  it('covers the week up to today, across the start of a month', () => {
    const days = lastDaysSpend([], new Date(2026, 6, 2))
    expect(days.map((d) => d.dateKey)).toEqual(['2026-06-26', '2026-06-27', '2026-06-28', '2026-06-29', '2026-06-30', '2026-07-01', '2026-07-02'])
    expect(days.at(-1)?.letter).toBe('T')
  })
  it('adds up spending after paybacks, and leaves income out', () => {
    const days = lastDaysSpend([row('2026-06-18', 40), row('2026-06-18', 60, { netAmount: 20 }), row('2026-06-18', -500), row('2026-06-01', 99)], today)
    expect(days.at(-1)?.amount).toBe(60)
    expect(days.reduce((sum, d) => sum + d.amount, 0)).toBe(60)
  })
})

describe('topShares', () => {
  const share = (id: string, amount: number) => ({ id, name: id, color: '#000000', amount })
  it('ranks them, and drops empty ones', () => {
    expect(topShares([share('a', 1), share('b', 3), share('c', 0)], 5, '#999999').map((s) => s.id)).toEqual(['b', 'a'])
  })
  it('adds the rest up without losing a cent', () => {
    const top = topShares([5, 4, 3, 2, 1].map((n) => share(`c${n}`, n)), 3, '#999999')
    expect(top.map((s) => s.name)).toEqual(['c5', 'c4', 'Other'])
    expect(top.reduce((sum, s) => sum + s.amount, 0)).toBe(15)
  })
})

it('puts breaking even in the middle of the gauge, and stops at its ends', () => {
  expect([-7, -1, 0, 0.5, 1].map(gaugePosition)).toEqual([0, 0, 0.5, 0.75, 1])
})

describe('ringSweeps', () => {
  const sum = (sweeps: number[]) => sweeps.reduce((a, b) => a + b, 0)
  it('is true to each share when every slice is big enough', () => {
    expect(ringSweeps([50, 25, 25], 20)).toEqual([180, 90, 90])
  })
  it('keeps a tiny slice visible and still closes the ring', () => {
    const sweeps = ringSweeps([98, 1, 1], 20)
    expect(sweeps[1]).toBeCloseTo(20)
    expect(sum(sweeps)).toBeCloseTo(360)
  })
  it('never overfills, however many slices there are', () => {
    expect(sum(ringSweeps(Array(30).fill(1), 20))).toBeCloseTo(360)
    expect(ringSweeps([0, 0], 20)).toEqual([0, 0])
  })
})

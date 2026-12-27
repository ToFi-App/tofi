import { describe, expect, it } from 'vitest'
import { summarizeGroup } from '@/lib/groups/groups'
import { tradeMarkers, buildSecurityHistory } from '@/lib/investments/securityHistory'
import { aggregateMonth } from '@/lib/transactions/aggregateMonth'
import { TOUR_ACCOUNTS, TOUR_TODAY, tourSample } from './sample'

const sample = tourSample()

describe('the tour’s made-up month', () => {
  it('counts less spending once its transfers are linked, which is what that page shows', () => {
    const before = aggregateMonth(sample.unlinkedFeed)
    const after = aggregateMonth(sample.feed)
    expect(before.totalExpense).toBeGreaterThan(after.totalExpense * 1.5)
    expect(before.totalIncome).toBeGreaterThan(after.totalIncome)
  })

  it('has a dinner friends paid part of back', () => {
    const dinner = sample.feed.find((item) => item.merchantName === 'Lantern Noodle House' && item.links.length > 0)!
    expect(dinner.links).toHaveLength(2)
    expect(sample.unpaidFeed.find((item) => item.id === dinner.id)!.links).toHaveLength(0)
  })

  it('has a trip with both spending and paybacks', () => {
    const trip = summarizeGroup(sample.trip, sample.groupIdByItem, sample.feedById)
    expect(trip.out).toBeGreaterThan(0)
    expect(trip.in).toBeGreaterThan(0)
  })

  it('adds its investment accounts up to one line', () => {
    const last = (points: { value: number }[]) => points[points.length - 1].value
    const sum = TOUR_ACCOUNTS.reduce((total, id) => total + last(sample.histories[id]), 0)
    expect(last(sample.combinedHistory)).toBeCloseTo(sum, 0)
  })

  it('has buys and sells to mark on the chart', () => {
    const { holding, inputs } = sample.traded
    const { points, trades } = buildSecurityHistory({
      closes: inputs.closes[holding.ticker!],
      splits: [],
      activity: inputs.activity,
      startDate: sample.startDate,
      latestPrice: holding.institutionPrice,
      today: TOUR_TODAY,
    })!
    const kinds = tradeMarkers(trades, points.map((p) => p.date)).map((m) => m.kind)
    expect(kinds).toHaveLength(inputs.activity.length)
    expect(new Set(kinds)).toEqual(new Set(['buy', 'sell']))
  })
})

import { describe, expect, it } from 'vitest'
import { bestInvestments, netWorthChange } from './investments'
import type { Holding } from '@/types/domain'

function holding(name: string, quantity: number, value: number, type = 'equity'): Holding {
  return { securityId: name, name, ticker: name, type, quantity, institutionValue: value } as unknown as Holding
}
const closes = (...pairs: [string, number][]) => pairs.map(([date, close]) => ({ date, close }))

describe('bestInvestments', () => {
  it('ranks held securities by price change over the year', () => {
    const result = bestInvestments({
      holdings: [
        { symbol: 'NVDA', holding: holding('NVIDIA', 10, 1500) },
        { symbol: 'VOO', holding: holding('Vanguard S&P 500', 2, 1100) },
      ],
      closesBySymbol: new Map([
        ['NVDA', closes(['2025-12-31', 90], ['2026-01-02', 100], ['2026-12-18', 148])],
        ['VOO', closes(['2026-01-02', 500], ['2026-12-18', 595])],
      ]),
      splits: [],
      year: 2026,
    })
    expect(result.map((r) => r.symbol)).toEqual(['NVDA', 'VOO'])
    expect(result[0].change).toBeCloseTo(0.48)
    expect(result[0].gain).toBe(480)
  })

  it('undoes a split during the year instead of reading it as a crash', () => {
    const [r] = bestInvestments({
      holdings: [{ symbol: 'ABC', holding: holding('ABC', 100, 1200) }],
      closesBySymbol: new Map([['ABC', closes(['2026-01-02', 100], ['2026-12-18', 12])]]),
      splits: [{ symbol: 'ABC', exDate: '2026-06-10', oldRate: 1, newRate: 10 }],
      year: 2026,
    })
    expect(r.change).toBeCloseTo(0.2)
  })

  it('skips cash and tiny positions', () => {
    const result = bestInvestments({
      holdings: [
        { symbol: 'TINY', holding: holding('Tiny', 1, 10) },
        { symbol: 'CASH', holding: holding('Cash', 100, 100, 'cash') },
      ],
      closesBySymbol: new Map([
        ['TINY', closes(['2026-01-02', 1], ['2026-12-18', 10])],
        ['CASH', closes(['2026-01-02', 1], ['2026-12-18', 1])],
      ]),
      splits: [],
      year: 2026,
    })
    expect(result).toEqual([])
  })
})

describe('netWorthChange', () => {
  it('measures from the bucket holding Jan 1 to the latest one', () => {
    const r = netWorthChange(
      [
        { start: '2025-12-29', netWorth: 50000 },
        { start: '2026-01-05', netWorth: 51000 },
        { start: '2026-12-14', netWorth: 57250 },
      ],
      2026,
    )
    expect(r).toMatchObject({ start: 50000, end: 57250, change: 7250 })
    expect(r?.share).toBeCloseTo(0.145)
  })

  it('is null when the series does not reach into the year', () => {
    expect(netWorthChange([{ start: '2025-06-01', netWorth: 100 }], 2026)).toBeNull()
  })
})

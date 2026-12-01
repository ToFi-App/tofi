import { describe, expect, it } from 'vitest'
import { bestInvestments, netWorthChange } from './investments'
import type { DailyClose, Holding, InvestmentActivity, Split } from '@/types/domain'

const TODAY = '2026-12-18'

function holding(ticker: string, quantity: number, price: number, overrides: Partial<Holding> = {}): Holding {
  return {
    securityId: `sec-${ticker}`,
    name: `${ticker} Inc`,
    ticker,
    type: 'equity',
    quantity,
    institutionPrice: price,
    institutionValue: quantity * price,
    costBasis: null,
    optionContract: null,
    ...overrides,
  } as unknown as Holding
}
const trade = (ticker: string, date: string, subtype: 'buy' | 'sell', quantity: number, amount: number) =>
  ({ investmentTransactionId: `${ticker}-${date}-${subtype}`, date, securityId: `sec-${ticker}`, type: subtype, subtype, quantity, amount, price: Math.abs(amount / quantity), isCashTransfer: false }) as unknown as InvestmentActivity
// Some activity the account served from before the year, so "no trades this year" is known, not assumed.
const deposit = { investmentTransactionId: 'dep', date: '2025-03-01', securityId: null, type: 'cash', subtype: 'deposit', quantity: 0, amount: -5000, price: 0, isCashTransfer: true } as unknown as InvestmentActivity
const closes = (...pairs: [string, number][]): DailyClose[] => pairs.map(([date, close]) => ({ date, close }) as DailyClose)

function account(holdings: Holding[], activity: InvestmentActivity[], prices: Record<string, DailyClose[]>, splits: Split[] = []) {
  return { holdings, activity: [deposit, ...activity], closes: prices, splits }
}

describe('bestInvestments', () => {
  it('measures a position held all year from the last close before January', () => {
    const [r] = bestInvestments({
      accounts: [account([holding('AAA', 10, 148)], [], { AAA: closes(['2025-12-31', 100], ['2026-01-02', 110], [TODAY, 148]) })],
      year: 2026,
      today: TODAY,
    })
    expect(r).toMatchObject({ symbol: 'AAA', name: 'AAA Inc', gain: 480 })
    expect(r.change).toBeCloseTo(0.48)
  })

  it('credits shares bought during the year only with what they did after the purchase', () => {
    // Up 48% on the year, but these 10 shares were bought in October for $1,400.
    const [r] = bestInvestments({
      accounts: [
        account([holding('AAA', 10, 148, { costBasis: 1400 })], [trade('AAA', '2026-10-01', 'buy', 10, 1400)], {
          AAA: closes(['2025-12-31', 100], [TODAY, 148]),
        }),
      ],
      year: 2026,
      today: TODAY,
    })
    expect(r.gain).toBe(80)
    expect(r.change).toBeCloseTo(80 / 1400)
  })

  it('counts money added mid-year as money in, not as a gain', () => {
    // 5 shares held from January ($500), 5 more bought in October for $700, 10 worth $1,480 now.
    const [r] = bestInvestments({
      accounts: [
        account([holding('AAA', 10, 148)], [trade('AAA', '2026-10-01', 'buy', 5, 700)], {
          AAA: closes(['2025-12-31', 100], [TODAY, 148]),
        }),
      ],
      year: 2026,
      today: TODAY,
    })
    expect(r.gain).toBe(280)
    expect(r.change).toBeCloseTo(280 / 1200)
  })

  it('undoes a split once, however many accounts hold the stock', () => {
    // 10 shares at $100 in January, split 10-for-1 in June, 100 shares at $12 now: +20% in each account.
    const split: Split = { symbol: 'ABC', exDate: '2026-06-10', oldRate: 1, newRate: 10 } as Split
    const prices = { ABC: closes(['2025-12-31', 100], [TODAY, 12]) }
    const result = bestInvestments({
      accounts: [account([holding('ABC', 100, 12)], [], prices, [split, split]), account([holding('ABC', 100, 12)], [], prices, [split, split])],
      year: 2026,
      today: TODAY,
    })
    expect(result).toHaveLength(1)
    expect(result[0].change).toBeCloseTo(0.2)
    expect(result[0].gain).toBe(400)
  })

  it('ranks by return and pools a stock held in two accounts', () => {
    const prices = { AAA: closes(['2025-12-31', 100], [TODAY, 110]), BBB: closes(['2025-12-31', 50], [TODAY, 75]) }
    const result = bestInvestments({
      accounts: [
        account([holding('AAA', 10, 110), holding('BBB', 4, 75)], [], prices),
        account([holding('AAA', 10, 110, { costBasis: 1000 })], [trade('AAA', '2026-12-01', 'buy', 10, 1000)], prices),
      ],
      year: 2026,
      today: TODAY,
    })
    expect(result.map((r) => r.symbol)).toEqual(['BBB', 'AAA'])
    // AAA: $100 on $1,000 held all year, plus $100 on $1,000 bought in December.
    expect(result[1].gain).toBe(200)
    expect(result[1].change).toBeCloseTo(0.1)
  })

  it('leaves out accounts whose trades it cannot see, cash, and tiny positions', () => {
    const prices = { AAA: closes(['2025-12-31', 100], [TODAY, 148]), TINY: closes(['2025-12-31', 1], [TODAY, 10]) }
    const result = bestInvestments({
      accounts: [
        { holdings: [holding('AAA', 10, 148, { costBasis: 200 })], activity: [], closes: prices, splits: [] },
        account([holding('TINY', 1, 10), holding('CASH', 100, 1, { type: 'cash' })], [], prices),
      ],
      year: 2026,
      today: TODAY,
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

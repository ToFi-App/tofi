import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import TestRenderer, { act } from 'react-test-renderer'
import type { HoldingsStatus } from '@/lib/investments/availability'

const account = (id: string, name: string) => ({ account_id: id, name, itemId: `item-${id}`, balances: { current: 100 } })
const history = (value: number) => ({
  history: { points: [{ date: '2026-08-01', value, netDeposits: 0 }], flat: { count: 0, value: 0 }, incomplete: false },
  inputs: null,
  earliest: '2026-08-01',
  priceEarliest: '2026-08-01',
  today: '2026-08-08',
  isLoading: false,
  isRateLimited: false,
  tradesUnavailable: false,
  trades: 'ready',
})
const noHistory = { ...history(0), history: null, tradesUnavailable: true, trades: 'unavailable' }

let isFlagOn = true
vi.mock('@/lib/featureFlags/useFeatureFlag', () => ({
  useFeatureFlag: (key: string) => key === 'subscription-model' && isFlagOn,
}))

let statuses: Map<string, HoldingsStatus>
let histories: Map<string, unknown>
const accounts = [account('a', 'Brokerage'), account('b', 'Roth IRA')]
vi.mock('@/hooks/useInvestmentPortfolio', () => ({
  useInvestmentPortfolio: () => ({
    investmentAccounts: accounts,
    holdingsByAccount: new Map([['a', [{ securityId: 's' }]]]),
    failedHoldings: new Set([...statuses].filter(([, status]) => status === 'failed').map(([id]) => id)),
    holdingsStatuses: statuses,
    histories,
  }),
}))

const { useInvestmentScope } = await import('./useInvestmentScope')

function scope() {
  let result: ReturnType<typeof useInvestmentScope>
  function Harness() {
    result = useInvestmentScope(null)
    return null
  }
  act(() => {
    TestRenderer.create(createElement(Harness))
  })
  return result!
}

describe('useInvestmentScope across accounts', () => {
  beforeEach(() => {
    isFlagOn = true
  })

  it('draws the others when one account never got its holdings, and says which is left out', () => {
    statuses = new Map([['a', 'ready'], ['b', 'missing']])
    histories = new Map<string, unknown>([['a', history(100)], ['b', history(900)]])

    const { investmentHistory, leftOutOfChart } = scope()

    expect(investmentHistory.history?.points[0].value).toBe(100)
    expect(leftOutOfChart).toEqual([{ accountId: 'b', name: 'Roth IRA', status: 'missing' }])
  })

  it("doesn't let one failed account hold back every other account's chart", () => {
    statuses = new Map([['a', 'ready'], ['b', 'failed']])
    histories = new Map<string, unknown>([['a', history(100)], ['b', noHistory]])

    const { investmentHistory } = scope()

    expect(investmentHistory.history?.points[0].value).toBe(100)
    expect(investmentHistory.trades).toBe('ready')
  })

  it('waits while an account is still being fetched, so the line never jumps', () => {
    statuses = new Map([['a', 'ready'], ['b', 'fetching']])
    histories = new Map<string, unknown>([['a', history(100)], ['b', noHistory]])

    expect(scope().investmentHistory.history).toBeNull()
  })

  it('counts every account, as before, with the subscription-model flag off', () => {
    isFlagOn = false
    statuses = new Map([['a', 'ready'], ['b', 'missing']])
    histories = new Map<string, unknown>([['a', history(100)], ['b', history(900)]])

    const { investmentHistory, leftOutOfChart } = scope()

    expect(investmentHistory.history?.points[0].value).toBe(1000)
    expect(leftOutOfChart).toEqual([])
  })
})

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import TestRenderer, { act } from 'react-test-renderer'
import { QueryClient, QueryClientProvider, useQueries, useQuery } from '@tanstack/react-query'

// React Native has a window; without one the query library takes this for a server and never re-asks.
vi.hoisted(() => {
  ;(globalThis as { window?: unknown }).window ??= globalThis
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
})
vi.mock('@/lib/storage/openStore', () => ({
  openStore: () => ({ getString: () => undefined, getNumber: () => undefined, set: () => {}, delete: () => {}, getAllKeys: () => [] }),
}))

let isFlagOn = true
vi.mock('@/lib/featureFlags/useFeatureFlag', () => ({
  useFeatureFlag: (key: string) => key === 'subscription-model' && isFlagOn,
}))

// A brokerage connected a minute ago: it has a balance, and nothing else yet.
const accounts = [
  {
    account_id: 'a',
    name: 'Brokerage',
    type: 'investment',
    itemId: 'item-a',
    connectedAt: '2026-08-08T11:59:00Z',
    balances: { current: 100 },
  },
]
vi.mock('@/hooks/useAccounts', () => ({ useAccounts: () => ({ data: accounts }) }))

const holdings = vi.fn(async () => [])
const activity = vi.fn(async () => ({ transactions: [], securities: [] }))
const describeQuery = (name: string, queryFn: () => Promise<unknown>) => (input: unknown, options: object) => ({
  queryKey: [name, input],
  queryFn,
  ...options,
})
const investments = { holdings: describeQuery('holdings', holdings), activity: describeQuery('activity', activity) }
const never = { useQuery: (_input: unknown, options: object) => useQuery({ queryKey: ['prices'], queryFn: () => ({}), ...options, enabled: false }) }
vi.mock('@/lib/api/client', () => ({
  api: {
    useQueries: (build: (t: unknown) => never[]) => useQueries({ queries: build({ investments }) }),
    investments: { latestPrices: never, priceHistory: never },
  },
}))

const { useInvestmentPortfolio } = await import('./useInvestmentPortfolio')

let portfolio: ReturnType<typeof useInvestmentPortfolio>
let renderer: TestRenderer.ReactTestRenderer
let client: QueryClient
const wait = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)))

async function mount() {
  function Harness() {
    portfolio = useInvestmentPortfolio()
    return null
  }
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  await act(async () => {
    renderer = TestRenderer.create(createElement(QueryClientProvider, { client }, createElement(Harness)))
  })
  await wait(100)
}

describe('useInvestmentPortfolio with a brokerage connected a minute ago', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: Date.parse('2026-08-08T12:00:00Z') })
    vi.clearAllMocks()
  })
  afterEach(() => {
    act(() => renderer.unmount())
    client.clear()
    vi.useRealTimers()
  })

  it('keeps asking, and calls the gaps loading', async () => {
    isFlagOn = true
    await mount()

    expect(portfolio.holdingsStatuses.get('a')).toBe('loading')
    expect(portfolio.histories.get('a')).toMatchObject({ trades: 'loading', tradesUnavailable: true })

    await wait(60_000)
    expect(holdings).toHaveBeenCalledTimes(3)
    expect(activity).toHaveBeenCalledTimes(3)
  })

  it('asks once and has nothing to say about it with the subscription-model flag off', async () => {
    isFlagOn = false
    await mount()

    expect(portfolio.histories.get('a')).toMatchObject({ trades: 'ready', tradesUnavailable: false })

    await wait(5 * 60_000)
    expect(holdings).toHaveBeenCalledTimes(1)
    expect(activity).toHaveBeenCalledTimes(1)
  })
})

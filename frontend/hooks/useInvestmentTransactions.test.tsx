import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import TestRenderer, { act } from 'react-test-renderer'
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import type { InvestmentTransaction } from '@/types/domain'

// React Native has a window; without one the query library takes this for a server and never re-asks.
vi.hoisted(() => {
  ;(globalThis as { window?: unknown }).window ??= globalThis
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
})

// The real query library over a fake Plaid: what's under test is when it asks again and when it stops.
const store = new Map<string, string | number>()
vi.mock('@/lib/storage/openStore', () => ({
  openStore: () => ({
    getString: (key: string) => store.get(key),
    getNumber: (key: string) => store.get(key),
    set: (key: string, value: string | number) => store.set(key, value),
    delete: (key: string) => store.delete(key),
    getAllKeys: () => [...store.keys()],
  }),
}))
let isFlagOn = true
vi.mock('@/lib/featureFlags/useFeatureFlag', () => ({
  useFeatureFlag: (key: string) => key === 'subscription-model' && isFlagOn,
}))
const fetchTransactions = vi.fn()
vi.mock('@/lib/api/client', () => ({
  api: {
    investments: {
      transactions: {
        useQuery: (input: { startDate: string }, options: object) =>
          useQuery({ queryKey: [input], queryFn: () => fetchTransactions(input), ...options }),
      },
    },
  },
}))

const { useInvestmentTransactions } = await import('./useInvestmentTransactions')

const NOW = Date.parse('2026-08-08T12:00:00Z')
const row = (id: string, date: string) => ({ investmentTransactionId: id, date }) as InvestmentTransaction
const answer = (...rows: InvestmentTransaction[]) => ({ byItem: { 'item-1': rows }, itemErrors: [] })
const failure = (errorCode: string) => ({ byItem: {}, itemErrors: [{ itemId: 'item-1', message: '', errorCode }] })
const itemIds = ['item-1']

let seen: InvestmentTransaction[] = []
let renderer: TestRenderer.ReactTestRenderer
let client: QueryClient

async function mount(connectedAt: string) {
  const connected = new Map([['item-1', connectedAt]])
  function Harness() {
    seen = useInvestmentTransactions(itemIds, connected).transactions
    return null
  }
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  await act(async () => {
    renderer = TestRenderer.create(createElement(QueryClientProvider, { client }, createElement(Harness)))
  })
  await wait(100)
}
const wait = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)))

describe('useInvestmentTransactions', () => {
  beforeEach(() => {
    isFlagOn = true
    vi.useFakeTimers({ now: NOW })
    store.clear()
    fetchTransactions.mockReset()
  })
  afterEach(() => {
    act(() => renderer.unmount())
    client.clear()
    vi.useRealTimers()
  })

  it('keeps asking for the full two years until older history arrives, then stops', async () => {
    fetchTransactions
      .mockResolvedValueOnce(failure('PRODUCT_NOT_READY'))
      .mockResolvedValueOnce(answer(row('new', '2026-08-01')))
      .mockResolvedValue(answer(row('new', '2026-08-01'), row('old', '2025-02-01')))

    await mount('2026-08-08T11:59:00Z')
    expect(seen).toEqual([])
    await wait(30_000)
    expect(seen.map((t) => t.investmentTransactionId)).toEqual(['new'])
    await wait(30_000)
    expect(seen.map((t) => t.investmentTransactionId)).toEqual(['new', 'old'])

    await wait(5 * 60_000)
    expect(fetchTransactions).toHaveBeenCalledTimes(3)
    for (const [input] of fetchTransactions.mock.calls) expect(input.startDate).toBe('2024-08-08')
  })

  it('gives up after ten minutes when nothing older ever comes', async () => {
    fetchTransactions.mockResolvedValue(answer(row('new', '2026-08-01')))
    await mount('2026-08-08T11:59:00Z')
    await wait(15 * 60_000)
    const calls = fetchTransactions.mock.calls.length
    expect(calls).toBeGreaterThan(10)
    await wait(30 * 60_000)
    expect(fetchTransactions).toHaveBeenCalledTimes(calls)
  })

  it('asks once when the connection is old, or can never have investment history', async () => {
    fetchTransactions.mockResolvedValue(answer(row('new', '2026-08-01')))
    await mount('2026-07-01T12:00:00Z')
    await wait(5 * 60_000)
    expect(fetchTransactions).toHaveBeenCalledTimes(1)
    act(() => renderer.unmount())

    fetchTransactions.mockReset().mockResolvedValue(failure('PRODUCTS_NOT_SUPPORTED'))
    store.clear()
    await mount('2026-08-08T12:04:00Z')
    await wait(5 * 60_000)
    expect(fetchTransactions).toHaveBeenCalledTimes(1)
  })

  // Written before the flag: a first answer holding only the last month was marked fully loaded.
  const markedLoaded = () => {
    store.set('investment-transfers-v4:item-1', JSON.stringify([row('new', '2026-08-01')]))
    store.set('investment-transfers-v4-backfilled-through:item-1', '2026-08-07')
  }
  const askedFrom = () => fetchTransactions.mock.calls.map(([input]) => input.startDate)

  it('asks once more for two years from an item marked loaded before, keeping its rows meanwhile', async () => {
    markedLoaded()
    fetchTransactions.mockResolvedValue(answer(row('new', '2026-08-01'), row('old', '2025-02-01')))

    await mount('2026-01-01T12:00:00Z')
    expect(askedFrom()).toEqual(['2024-08-08'])
    expect(seen.map((t) => t.investmentTransactionId)).toEqual(['new', 'old'])
    act(() => renderer.unmount())

    await mount('2026-01-01T12:00:00Z')
    expect(askedFrom()).toEqual(['2024-08-08', '2026-07-09'])
  })

  it('with the flag off, takes the first answer as everything and asks once', async () => {
    isFlagOn = false
    fetchTransactions.mockResolvedValue(answer(row('new', '2026-08-01')))

    await mount('2026-08-08T11:59:00Z')
    await wait(15 * 60_000)

    expect(fetchTransactions).toHaveBeenCalledTimes(1)
    expect(store.get('investment-transfers-v4-backfilled-through:item-1')).toBe('2026-08-08')
  })

  it('with the flag off, trusts an item marked loaded before', async () => {
    isFlagOn = false
    markedLoaded()
    fetchTransactions.mockResolvedValue(answer())

    await mount('2026-01-01T12:00:00Z')

    expect(askedFrom()).toEqual(['2026-07-09'])
  })
})

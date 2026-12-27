import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createElement, type ReactElement } from 'react'
import TestRenderer, { act } from 'react-test-renderer'

let isFlagOn = true
vi.mock('@/lib/featureFlags/useFeatureFlag', () => ({
  useFeatureFlag: (key: string) => key === 'subscription-model' && isFlagOn,
}))

const invalidate = {
  accounts: vi.fn(async () => {}),
  holdings: vi.fn(async () => {}),
  activity: vi.fn(async () => {}),
  transactions: vi.fn(async () => {}),
  syncedAt: vi.fn(async () => {}),
}
/** The lists otherwise reused for an hour. */
const editedLists = vi.fn(async () => {})
const utils = {
  accounts: { list: { invalidate: invalidate.accounts }, listInstitutions: { invalidate: editedLists } },
  categories: { list: { invalidate: editedLists } },
  subcategories: { list: { invalidate: editedLists } },
  plaidCategoryMappings: { list: { invalidate: editedLists } },
  vendorMappings: { list: { invalidate: editedLists } },
  accountOrders: { list: { invalidate: editedLists } },
  investments: {
    holdings: { invalidate: invalidate.holdings },
    activity: { invalidate: invalidate.activity },
    transactions: { invalidate: invalidate.transactions },
    syncedAt: { invalidate: invalidate.syncedAt },
  },
}
vi.mock('@/lib/api/client', () => ({ api: { useUtils: () => utils } }))
vi.mock('@/lib/ui/haptics', () => ({ haptics: { tap: () => {} } }))
vi.mock('react-native', () => ({ RefreshControl: () => null }))

const { usePullToRefresh } = await import('./usePullToRefresh')

describe('usePullToRefresh', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: Date.parse('2026-08-08T12:00:00Z') })
    vi.clearAllMocks()
    isFlagOn = true
  })
  afterEach(() => vi.useRealTimers())

  function mount() {
    let control: ReactElement<{ onRefresh: () => Promise<void> }>
    function Harness() {
      control = usePullToRefresh(async () => {})
      return null
    }
    act(() => {
      TestRenderer.create(createElement(Harness))
    })
    return () => act(async () => control.props.onRefresh())
  }

  it('leaves investments alone with the subscription-model flag off', async () => {
    isFlagOn = false
    await mount()()

    expect(invalidate.accounts).toHaveBeenCalledTimes(1)
    for (const call of [invalidate.holdings, invalidate.activity, invalidate.transactions, invalidate.syncedAt]) {
      expect(call).not.toHaveBeenCalled()
    }
    expect(editedLists).toHaveBeenCalledTimes(6)
  })

  it('reloads holdings and trades with the balances, but not again on a repeat pull', async () => {
    const pull = mount()

    await pull()
    for (const call of Object.values(invalidate)) expect(call).toHaveBeenCalledTimes(1)

    vi.advanceTimersByTime(10_000)
    await pull()
    expect(invalidate.accounts).toHaveBeenCalledTimes(2)
    expect(invalidate.holdings).toHaveBeenCalledTimes(1)
    expect(editedLists).toHaveBeenCalledTimes(12)

    vi.advanceTimersByTime(30_000)
    await pull()
    expect(invalidate.holdings).toHaveBeenCalledTimes(2)
    expect(invalidate.activity).toHaveBeenCalledTimes(2)
  })
})

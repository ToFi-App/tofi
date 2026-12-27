import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import TestRenderer, { act } from 'react-test-renderer'
import { resetOptimisticWrites } from '@/lib/api/optimistic'

/** The two cached lists, and every step in the order it happened. */
let cache: Record<string, any[]>
let log: string[]
let failDismissal: boolean

const list = (name: string) => ({
  getData: () => cache[name],
  setData: (_input: undefined, data: any[]) => {
    cache[name] = data
    log.push(`${name} shown: ${data.length}`)
  },
  cancel: async () => {},
  invalidate: async () => {},
})
const mutation = (run: (input: any) => Promise<unknown>) => ({ useMutation: () => ({ mutateAsync: run, isLoading: false }) })

vi.mock('@/lib/api/client', () => ({
  api: {
    useUtils: () => ({ transfers: { list: list('transfers') }, transferDismissals: { list: list('dismissals') } }),
    transfers: {
      list: { useQuery: () => ({ data: cache.transfers }) },
      create: mutation(async (input) => ({ id: 'real', ...input })),
      createMany: mutation(async () => {}),
      delete: mutation(async () => void log.push('delete sent')),
    },
    transferDismissals: {
      list: { useQuery: () => ({ data: cache.dismissals }) },
      create: mutation(async () => {
        log.push('dismissal sent')
        if (failDismissal) throw new Error('offline')
      }),
    },
  },
}))
const { useTransfers } = await import('./useTransfers')

function mount() {
  const ref: { current: ReturnType<typeof useTransfers> | null } = { current: null }
  act(() => {
    TestRenderer.create(createElement(() => ((ref.current = useTransfers()), null)))
  })
  return ref.current!
}

beforeEach(() => {
  resetOptimisticWrites()
  cache = { transfers: [{ id: 't1', expensePlaidTransactionId: 'e1' }], dismissals: [] }
  log = []
  failDismissal = false
})

describe('unmark', () => {
  it('records the dismissal before the transfer goes, on screen and on the server', async () => {
    // The other way round, auto-detection sees the legs unlinked and pairs them straight back up.
    await mount().unmark({ id: 't1' })
    expect(log).toEqual(['dismissals shown: 1', 'dismissal sent', 'transfers shown: 0', 'delete sent'])
  })

  it('puts the transfer back, and never deletes it, when the dismissal fails', async () => {
    failDismissal = true
    await expect(mount().unmark({ id: 't1' })).rejects.toThrow('offline')
    expect(cache.transfers.map((t) => t.id)).toEqual(['t1'])
    expect(cache.dismissals).toEqual([])
    expect(log).not.toContain('delete sent')
  })
})

it('leaves the list alone until the server has deleted, for the orphan sweep', async () => {
  await mount().delete({ id: 't1' })
  expect(log).toEqual(['delete sent'])
})

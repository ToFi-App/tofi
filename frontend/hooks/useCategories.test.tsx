import { beforeEach, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import TestRenderer, { act } from 'react-test-renderer'
import { resetOptimisticWrites } from '@/lib/api/optimistic'

let categories: { id: string }[]
let refreshed: string[]
/** What a list's refetch resolves with; a test can leave it hanging. */
let refetch: Promise<void>
const remove = vi.fn(async (_input: { id: string }) => {})
const create = vi.fn(async (_input: object) => ({ id: 'new' }))

vi.mock('@/lib/api/client', () => ({
  api: {
    useUtils: () =>
      new Proxy({}, {
        get: (_target, name: string) => ({
          list: {
            getData: () => categories,
            setData: (_input: undefined, data: { id: string }[]) => void (categories = data),
            cancel: async () => {},
            invalidate: () => {
              refreshed.push(name)
              return refetch
            },
          },
        }),
      }),
    categories: {
      list: { useQuery: () => ({ data: categories }) },
      create: { useMutation: () => ({ mutateAsync: create }) },
      update: { useMutation: () => ({}) },
      delete: { useMutation: () => ({ mutateAsync: remove }) },
    },
  },
}))
const { useCategories } = await import('./useCategories')

function mount() {
  const ref: { current: ReturnType<typeof useCategories> | null } = { current: null }
  act(() => {
    TestRenderer.create(createElement(() => ((ref.current = useCategories()), null)))
  })
  return ref.current!
}

beforeEach(() => {
  resetOptimisticWrites()
  categories = [{ id: 'pets' }, { id: 'food' }]
  refreshed = []
  refetch = Promise.resolve()
})

it('refreshes every list a deleted category was in', async () => {
  await mount().delete({ id: 'pets' })
  expect(categories).toEqual([{ id: 'food' }])
  expect(refreshed.sort()).toEqual([
    'budgets', 'categories', 'manualTransactions', 'plaidCategoryMappings', 'subcategories', 'transactionOverrides', 'vendorMappings',
  ])
})

it('puts the category back when the delete fails', async () => {
  remove.mockRejectedValueOnce(new Error('offline'))
  await expect(mount().delete({ id: 'pets' })).rejects.toThrow('offline')
  expect(categories).toEqual([{ id: 'pets' }, { id: 'food' }])
  expect(refreshed).toEqual(['categories'])
})

const pets = { name: 'Pets', color: '#EAB308', icon: 'home' }

it('lists a new category as soon as the server has made it, without waiting for the refetch', async () => {
  refetch = new Promise(() => {})
  await expect(mount().create(pets)).resolves.toEqual({ id: 'new' })
  expect(categories.map((c) => c.id)).toEqual(['pets', 'food', 'new'])
  expect(refreshed).toEqual(['categories'])
})

it('lists nothing new when creating fails', async () => {
  create.mockRejectedValueOnce(new Error('offline'))
  await expect(mount().create(pets)).rejects.toThrow('offline')
  expect(categories.map((c) => c.id)).toEqual(['pets', 'food'])
})

import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import TestRenderer, { act } from 'react-test-renderer'
import type { Category, ManualTransaction, TransactionGroup } from '@/types/domain'

const refusal = (status: number) => Object.assign(new Error('No'), { data: { httpStatus: status } })
const offline = () => new Error('Network request failed')

let calls: string[]
let refreshed: string[]
let lists: Record<string, unknown>
/** What a call does instead of succeeding, by its path. */
let trouble: Record<string, () => Error>
const alert = vi.fn()

/** `utils`, with every request answered by its own input and every list held in `lists`. */
const utils = new Proxy({}, {
  get: (_target, router: string) =>
    router === 'client'
      ? new Proxy({}, {
          get: (_t, name: string) =>
            new Proxy({}, {
              get: (_p, procedure: string) => ({
                mutate: async (input: { id?: string }) => {
                  const path = `${name}.${procedure}`
                  calls.push(path)
                  const error = trouble.all ?? trouble[path]
                  if (error) throw error()
                  return path === 'transactionGroups.setGroup' ? null : { id: 'from-server', ...input }
                },
              }),
            }),
        })
      : {
          list: {
            getData: () => lists[router],
            setData: (_input: undefined, data: unknown) => void (lists[router] = data),
            cancel: async () => {},
            invalidate: async () => void refreshed.push(router),
          },
        },
}) as never

vi.mock('@/lib/api/client', () => ({ api: { useUtils: () => utils } }))
vi.mock('react-native', () => ({ Alert: { alert }, AppState: { currentState: 'active', addEventListener: () => ({ remove() {} }) } }))
vi.mock('@/lib/observability/log', () => ({ reportError: vi.fn() }))
vi.mock('@/lib/ui/haptics', () => ({ haptics: { error: vi.fn() } }))
vi.mock('@/lib/storage/openStore', () => ({
  openStore: () => {
    const disk = new Map<string, string>()
    return { getString: (k: string) => disk.get(k), set: (k: string, v: string) => disk.set(k, v), delete: (k: string) => disk.delete(k) }
  },
}))
const { useOutboxSync } = await import('./useOutboxSync')
const boxes = await import('@/lib/outbox/outbox')

const pets: Category = { id: 'pets', name: 'Pets', color: '#EAB308', icon: 'home', isDefault: false }
const trip: TransactionGroup = { id: 'trip', name: 'Trip', color: '#EAB308', icon: null, resolvedAt: null, createdAt: '2026-06-01T00:00:00Z' }
const vet: ManualTransaction = { id: 'vet', amount: '40.00', type: 'expense', categoryId: 'pets', subcategoryId: null, date: '2026-06-17', note: 'Vet' }
const inTrip = { id: 'm1', groupId: 'trip', plaidTransactionId: null, manualTransactionId: 'vet' }
const petBudget = { id: 'b1', categoryId: 'pets', effectiveMonth: '2026-06-01', amount: '50.00', alertThreshold: null, period: 'monthly' as const }

let tree: TestRenderer.ReactTestRenderer
beforeEach(() => {
  calls = []
  refreshed = []
  trouble = {}
  lists = { categories: [], manualTransactions: [], budgets: [], transactionGroups: { groups: [], members: [] } }
  alert.mockClear()
  act(() => {
    tree = TestRenderer.create(createElement(() => (useOutboxSync('me'), null)))
  })
})
afterEach(() => {
  act(() => tree.unmount())
  boxes.outboxes.clear()
  boxes.outboxes.close()
})
const waiting = () => boxes.outboxes.hasUnsaved()

it('sends what was made offline in an order the server can accept', async () => {
  trouble = { all: offline }
  boxes.memberOutbox.save(inTrip)
  boxes.budgetOutbox.save(petBudget)
  boxes.manualOutbox.add(vet)
  boxes.groupOutbox.add(trip)
  boxes.categoryOutbox.add(pets)
  await boxes.outboxes.flush()
  expect(waiting()).toBe(true)

  trouble = {}
  calls = []
  await boxes.outboxes.flush()
  expect(calls.slice(0, 2).sort()).toEqual(['categories.create', 'transactionGroups.create'])
  expect(calls.slice(2, 4).sort()).toEqual(['budgets.set', 'manualTransactions.create'])
  expect(calls.slice(4)).toEqual(['transactionGroups.setGroup'])
  expect(waiting()).toBe(false)
  expect(lists.transactionGroups).toEqual({ groups: [trip], members: [inTrip] })
})

it('holds back only what uses a category the server is failing to save', async () => {
  trouble = { 'categories.create': () => refusal(500) }
  boxes.categoryOutbox.add(pets)
  boxes.manualOutbox.add(vet)
  boxes.manualOutbox.add({ ...vet, id: 'lunch', categoryId: null })
  await boxes.outboxes.flush()
  expect(calls.filter((call) => call === 'manualTransactions.create')).toHaveLength(1)
  expect(boxes.manualOutbox.getSnapshot().map((e) => [e.input.id, e.state])).toEqual([['vet', 'waiting']])
})

it('keeps the transactions when their new category is refused', async () => {
  trouble = { 'categories.create': () => refusal(400) }
  boxes.categoryOutbox.add(pets)
  boxes.manualOutbox.add(vet)
  boxes.budgetOutbox.save(petBudget)
  await boxes.outboxes.flush()
  expect(lists.manualTransactions).toEqual([{ ...vet, categoryId: null }])
  expect(calls).not.toContain('budgets.set')
  expect(alert.mock.calls).toEqual([['Couldn\'t save "Pets"', 'No']])
  expect(waiting()).toBe(false)
})

it('takes a deleted category out of what is still waiting, and refreshes every list it was in', async () => {
  trouble = { all: offline }
  boxes.manualOutbox.add(vet)
  boxes.budgetOutbox.save(petBudget)
  boxes.categoryOutbox.remove(pets)
  boxes.forgetCategory('pets')
  await boxes.outboxes.flush()
  trouble = {}
  calls = []
  refreshed = []
  lists.categories = [pets]
  await boxes.outboxes.flush()
  expect(calls).not.toContain('budgets.set')
  expect(lists.manualTransactions).toEqual([{ ...vet, categoryId: null }])
  expect(lists.categories).toEqual([])
  expect(refreshed).toEqual(
    expect.arrayContaining(['budgets', 'manualTransactions', 'plaidCategoryMappings', 'subcategories', 'transactionOverrides', 'vendorMappings']),
  )
})

it('sends a group made and resolved offline with both', async () => {
  trouble = { all: offline }
  boxes.groupOutbox.add(trip)
  boxes.groupOutbox.save({ ...trip, resolvedAt: '2026-06-20T00:00:00Z' })
  await boxes.outboxes.flush()
  trouble = {}
  await boxes.outboxes.flush()
  expect((lists.transactionGroups as { groups: TransactionGroup[] }).groups[0].resolvedAt).toBe('2026-06-20T00:00:00Z')
})

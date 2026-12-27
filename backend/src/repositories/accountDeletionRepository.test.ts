import { beforeEach, describe, expect, it, vi } from 'vitest'

const deleted: Array<{ table: unknown; userId: unknown }> = []

const tx = {
  delete: (table: unknown) => ({
    where: async (marker: any) => {
      deleted.push({ table, userId: marker.val })
    },
  }),
}

const dbMock = { transaction: vi.fn(async (fn: (t: typeof tx) => Promise<void>) => fn(tx)) }
vi.mock('../lib/db/client.js', () => ({ db: dbMock }))

vi.mock('drizzle-orm', async (importOriginal) => ({
  // Real module underneath: the schema evaluates drizzle helpers (sql\`\`, defaults) at import
  // time, so a closed mock breaks on every helper the schema grows to use.
  ...(await importOriginal<typeof import('drizzle-orm')>()),
  eq: vi.fn((col: unknown, val: unknown) => ({ op: 'eq', col, val })),
}))

/** Table name as drizzle records it, so assertions can talk about tables rather than objects. */
function name(table: any): string {
  const symbol = Object.getOwnPropertySymbols(table).find((s) => s.description?.includes('Name'))
  return symbol ? table[symbol] : 'unknown'
}

describe('accountDeletionRepository.deleteAllUserData', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    deleted.length = 0
  })

  it('deletes from every user-scoped table for that user alone', async () => {
    const { accountDeletionRepository } = await import('./accountDeletionRepository.js')

    await accountDeletionRepository.deleteAllUserData('user-1')

    expect(deleted.every((d) => d.userId === 'user-1')).toBe(true)
    expect(new Set(deleted.map((d) => name(d.table)))).toEqual(
      new Set([
        'transfers',
        'transfer_dismissals',
        'budgets',
        'transaction_overrides',
        'manual_transactions',
        'vendor_mappings',
        'plaid_category_mappings',
        'subcategories',
        'categories',
        'plaid_items',
        'plaid_credentials',
        'account_orders',
        'transaction_groups',
        'transaction_group_members',
        'push_tokens',
        'subscriptions',
      ]),
    )
  })

  // The auth user is deleted right after this, and every user_id foreign key is ON DELETE no
  // action, so a user-scoped table left off the list blocks deleting that user's account. This
  // catches the next table added to the schema without being added here.
  it('covers every table in the schema that has a user_id column', async () => {
    const schema = await import('../lib/db/schema.js')
    const { accountDeletionRepository } = await import('./accountDeletionRepository.js')

    await accountDeletionRepository.deleteAllUserData('user-1')

    const userScoped = Object.values(schema)
      .filter((value): value is any => typeof value === 'object' && value !== null && 'userId' in value)
      .map(name)
    expect(userScoped.length).toBeGreaterThan(0)
    expect(new Set(deleted.map((d) => name(d.table)))).toEqual(new Set(userScoped))
  })

  // Postgres rejects a delete that would orphan a referencing row, and none of these foreign
  // keys cascade — so ordering is the only thing keeping the transaction from failing.
  it('deletes referencing tables before the tables they point at', async () => {
    const { accountDeletionRepository } = await import('./accountDeletionRepository.js')

    await accountDeletionRepository.deleteAllUserData('user-1')

    const order = deleted.map((d) => name(d.table))
    const before = (a: string, b: string) => order.indexOf(a) < order.indexOf(b)

    for (const referencing of [
      'budgets',
      'vendor_mappings',
      'plaid_category_mappings',
      'manual_transactions',
      'transaction_overrides',
      'subcategories',
    ]) {
      expect(before(referencing, 'categories')).toBe(true)
    }
    expect(before('subcategories', 'categories')).toBe(true)
    expect(before('transfers', 'manual_transactions')).toBe(true)
    expect(before('transaction_group_members', 'transaction_groups')).toBe(true)
    expect(before('transaction_group_members', 'manual_transactions')).toBe(true)
  })

  it('runs as a single transaction', async () => {
    const { accountDeletionRepository } = await import('./accountDeletionRepository.js')

    await accountDeletionRepository.deleteAllUserData('user-1')

    expect(dbMock.transaction).toHaveBeenCalledTimes(1)
  })
})

import { beforeEach, describe, expect, it, vi } from 'vitest'

const serviceMock = { sync: vi.fn() }
vi.mock('../services/transactionSyncService.js', () => ({ transactionSyncService: serviceMock }))

const migrationRepoMock = { migrate: vi.fn() }
vi.mock('../repositories/transactionIdMigrationRepository.js', () => ({ transactionIdMigrationRepository: migrationRepoMock }))

describe('transactions router', () => {
  beforeEach(() => vi.clearAllMocks())

  it('sync passes the authenticated user id and cursor map through', async () => {
    serviceMock.sync.mockResolvedValue({ added: [], modified: [], removed: [], cursors: {}, hasMore: false })
    const { transactionsRouter } = await import('./transactions.js')
    const caller = transactionsRouter.createCaller({ userId: 'user-1', email: null, jwt: 'jwt-1' })

    await caller.sync({ cursors: { 'item-1': 'cursor-1' } })

    expect(serviceMock.sync).toHaveBeenCalledWith('user-1', { 'item-1': 'cursor-1' })
  })
  it('migrateIds hands the whole batch over in one call', async () => {
    const { transactionsRouter } = await import('./transactions.js')
    const caller = transactionsRouter.createCaller({ userId: 'user-1', email: null, jwt: 'jwt-1' })
    const migrations = [{ oldId: 'p1', newId: 'n1' }, { oldId: 'p2', newId: 'n2' }]

    await caller.migrateIds({ migrations })

    expect(migrationRepoMock.migrate).toHaveBeenCalledTimes(1)
    expect(migrationRepoMock.migrate).toHaveBeenCalledWith('jwt-1', migrations)
  })
})

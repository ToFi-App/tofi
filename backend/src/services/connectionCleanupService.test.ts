import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const subs = { listEndedWithConnections: vi.fn(), get: vi.fn() }
vi.mock('../repositories/subscriptionRepository.js', () => ({ subscriptionRepository: subs }))
const items = { listAllDecryptedTokens: vi.fn() }
vi.mock('../repositories/plaidItemRepository.js', () => ({ plaidItemRepository: items }))
const refresh = vi.fn()
vi.mock('./subscriptionService.js', () => ({ subscriptionService: { refresh } }))
const remove = vi.fn()
vi.mock('./plaidRemovalService.js', () => ({ plaidRemovalService: { remove } }))

const { connectionCleanupService } = await import('./connectionCleanupService.js')

const tofi = { itemId: 'tofi', accessToken: 't', usesTofiKey: true }
const own = { itemId: 'own', accessToken: 'o', usesTofiKey: false }
const ended = { expiresAt: new Date('2027-01-06T23:59:00Z') }

beforeEach(() => {
  vi.resetAllMocks()
  vi.useFakeTimers({ now: new Date('2027-01-10T00:00:00Z') })
  subs.listEndedWithConnections.mockResolvedValue(['user-1'])
  subs.get.mockResolvedValue(ended)
  items.listAllDecryptedTokens.mockResolvedValue([tofi, own])
})
afterEach(() => vi.useRealTimers())

describe('connectionCleanupService.run', () => {
  it('looks for plans that ended three days ago', async () => {
    await connectionCleanupService.run({ remove: false })
    expect(subs.listEndedWithConnections).toHaveBeenCalledWith(new Date('2027-01-07T00:00:00Z'))
  })

  it('only counts unless told to remove', async () => {
    await expect(connectionCleanupService.run({ remove: false })).resolves.toEqual({
      removing: false, users: 1, connections: 1, renewed: 0, failed: 0,
    })
    expect(remove).not.toHaveBeenCalled()
  })

  it("removes connections on ToFi's key and never a user's own", async () => {
    await expect(connectionCleanupService.run({ remove: true })).resolves.toMatchObject({ connections: 1, failed: 0 })
    expect(remove.mock.calls).toEqual([['user-1', tofi]])
  })

  it('checks RevenueCat first, and keeps everything if the plan came back', async () => {
    refresh.mockImplementation(async () => subs.get.mockResolvedValue({ expiresAt: new Date('2027-02-01') }))
    await expect(connectionCleanupService.run({ remove: true })).resolves.toMatchObject({ users: 0, renewed: 1 })
    expect(remove).not.toHaveBeenCalled()
  })

  it('leaves a user alone when RevenueCat fails, and goes on to the next', async () => {
    subs.listEndedWithConnections.mockResolvedValue(['user-1', 'user-2'])
    refresh.mockRejectedValueOnce(new Error('503'))
    await expect(connectionCleanupService.run({ remove: true })).resolves.toMatchObject({ users: 1, failed: 1 })
    expect(remove.mock.calls).toEqual([['user-2', tofi]])
  })

  it('counts a connection Plaid would not remove as failed', async () => {
    remove.mockRejectedValue(new Error('Plaid down'))
    await expect(connectionCleanupService.run({ remove: true })).resolves.toMatchObject({ connections: 0, failed: 1 })
  })
})

import { beforeEach, describe, expect, it, vi } from 'vitest'

const credRepoMock = { getDecrypted: vi.fn() }
const itemRepoMock = { listDecryptedTokens: vi.fn() }
const investmentRepoMock = { getHoldings: vi.fn(), getAccountActivity: vi.fn(), getInvestmentsSyncedAt: vi.fn() }
vi.mock('../repositories/plaidCredentialRepository.js', () => ({ plaidCredentialRepository: credRepoMock }))
vi.mock('../repositories/plaidItemRepository.js', () => ({ plaidItemRepository: itemRepoMock }))
vi.mock('../repositories/investmentRepository.js', () => ({ investmentRepository: investmentRepoMock }))
vi.mock('../lib/plaid/client.js', () => ({ createPlaidClient: vi.fn(() => ({ tag: 'client' })) }))
const { DataProfile } = await import('../lib/observability/dataProfile.js')

describe('investments router', () => {
  beforeEach(() => vi.clearAllMocks())

  async function caller() {
    const { investmentsRouter } = await import('./investments.js')
    return investmentsRouter.createCaller({ userId: 'user-1', email: null, jwt: 'jwt-1' })
  }

  it('holdings resolves the item token and fetches for the given account', async () => {
    credRepoMock.getDecrypted.mockResolvedValue({ clientId: 'c', secret: 's', environment: 'sandbox' })
    itemRepoMock.listDecryptedTokens.mockResolvedValue([
      { itemId: 'item-1', accessToken: 'token-1', institutionName: 'Chase', institutionId: 'ins_1', institutionLogo: null },
    ])
    investmentRepoMock.getHoldings.mockResolvedValue([{ securityId: 's1' }])

    const result = await (await caller()).holdings({ itemId: 'item-1', accountId: 'acc-ira' })

    expect(investmentRepoMock.getHoldings).toHaveBeenCalledWith({ tag: 'client' }, 'token-1', 'acc-ira', expect.any(DataProfile))
    expect(result).toEqual([{ securityId: 's1' }])
  })

  it('reads credentials and items once for overlapping calls, and again for a later one', async () => {
    credRepoMock.getDecrypted.mockResolvedValue({ clientId: 'c', secret: 's', environment: 'sandbox' })
    itemRepoMock.listDecryptedTokens.mockResolvedValue([
      { itemId: 'item-1', accessToken: 'token-1', institutionName: 'Chase', institutionId: 'ins_1', institutionLogo: null },
    ])
    investmentRepoMock.getHoldings.mockResolvedValue([{ securityId: 's1' }])
    const api = await caller()

    await Promise.all(['a', 'b', 'c'].map((accountId) => api.holdings({ itemId: 'item-1', accountId })))
    expect(investmentRepoMock.getHoldings).toHaveBeenCalledTimes(3)
    expect(credRepoMock.getDecrypted).toHaveBeenCalledTimes(1)
    expect(itemRepoMock.listDecryptedTokens).toHaveBeenCalledTimes(1)

    await api.holdings({ itemId: 'item-1', accountId: 'a' })
    expect(credRepoMock.getDecrypted).toHaveBeenCalledTimes(2)
  })

  it('holdings rejects an itemId that does not belong to the user', async () => {
    credRepoMock.getDecrypted.mockResolvedValue({ clientId: 'c', secret: 's', environment: 'sandbox' })
    itemRepoMock.listDecryptedTokens.mockResolvedValue([])

    await expect((await caller()).holdings({ itemId: 'item-x', accountId: 'acc-1' })).rejects.toThrow(/not linked/i)
    expect(investmentRepoMock.getHoldings).not.toHaveBeenCalled()
  })

  it('syncedAt reads the item-wide investments sync time with the item token', async () => {
    credRepoMock.getDecrypted.mockResolvedValue({ clientId: 'c', secret: 's', environment: 'sandbox' })
    itemRepoMock.listDecryptedTokens.mockResolvedValue([
      { itemId: 'item-1', accessToken: 'token-1', institutionName: 'Chase', institutionId: 'ins_1', institutionLogo: null },
    ])
    investmentRepoMock.getInvestmentsSyncedAt.mockResolvedValue('2026-08-20T09:00:00Z')

    const result = await (await caller()).syncedAt({ itemId: 'item-1' })

    expect(investmentRepoMock.getInvestmentsSyncedAt).toHaveBeenCalledWith({ tag: 'client' }, 'token-1')
    expect(result).toBe('2026-08-20T09:00:00Z')
  })

  it('syncedAt rejects an itemId that does not belong to the user', async () => {
    credRepoMock.getDecrypted.mockResolvedValue({ clientId: 'c', secret: 's', environment: 'sandbox' })
    itemRepoMock.listDecryptedTokens.mockResolvedValue([])

    await expect((await caller()).syncedAt({ itemId: 'item-x' })).rejects.toThrow(/not linked/i)
    expect(investmentRepoMock.getInvestmentsSyncedAt).not.toHaveBeenCalled()
  })

  it('holdings rejects when no Plaid credentials exist', async () => {
    credRepoMock.getDecrypted.mockResolvedValue(null)

    await expect((await caller()).holdings({ itemId: 'item-1', accountId: 'acc-1' })).rejects.toThrow(/credentials/i)
  })

  it('activity fetches one account\'s full activity with that item\'s token', async () => {
    credRepoMock.getDecrypted.mockResolvedValue({ clientId: 'c', secret: 's', environment: 'sandbox' })
    itemRepoMock.listDecryptedTokens.mockResolvedValue([
      { itemId: 'item-1', accessToken: 'token-1', institutionName: 'Chase', institutionId: 'ins_1', institutionLogo: null },
    ])
    investmentRepoMock.getAccountActivity.mockResolvedValue({ transactions: [], securities: [] })

    const result = await (await caller()).activity({
      itemId: 'item-1',
      accountId: 'acc-ira',
      startDate: '2023-10-06',
      endDate: '2025-10-06',
    })

    expect(investmentRepoMock.getAccountActivity).toHaveBeenCalledWith(
      { tag: 'client' },
      'token-1',
      'acc-ira',
      '2023-10-06',
      '2025-10-06',
      expect.any(DataProfile),
    )
    expect(result).toEqual({ transactions: [], securities: [] })
  })

  it('activity rejects an itemId that does not belong to the user', async () => {
    credRepoMock.getDecrypted.mockResolvedValue({ clientId: 'c', secret: 's', environment: 'sandbox' })
    itemRepoMock.listDecryptedTokens.mockResolvedValue([])

    await expect(
      (await caller()).activity({ itemId: 'item-x', accountId: 'a', startDate: '2023-10-06', endDate: '2025-10-06' }),
    ).rejects.toThrow(/not linked/i)
    expect(investmentRepoMock.getAccountActivity).not.toHaveBeenCalled()
  })
})

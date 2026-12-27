import { beforeEach, describe, expect, it, vi } from 'vitest'

const serviceMock = { createLinkToken: vi.fn(), exchangeToken: vi.fn() }
vi.mock('../services/plaidLinkService.js', () => ({ plaidLinkService: serviceMock }))

describe('plaidLink router', () => {
  beforeEach(() => vi.clearAllMocks())

  it('createLinkToken delegates to the service with the authenticated user', async () => {
    serviceMock.createLinkToken.mockResolvedValue({ linkToken: 'link-abc' })
    const { plaidLinkRouter } = await import('./plaidLink.js')
    const caller = plaidLinkRouter.createCaller({ userId: 'user-1', email: 'user@example.com', jwt: 'jwt-1' })

    expect(await caller.createLinkToken()).toEqual({ linkToken: 'link-abc' })
    expect(serviceMock.createLinkToken).toHaveBeenCalledWith('user-1', 'user@example.com', undefined)
  })

  it('createLinkToken passes on what is being linked', async () => {
    const { plaidLinkRouter } = await import('./plaidLink.js')
    const caller = plaidLinkRouter.createCaller({ userId: 'user-1', email: null, jwt: 'jwt-1' })

    await caller.createLinkToken({ kind: 'brokerage' })

    expect(serviceMock.createLinkToken).toHaveBeenCalledWith('user-1', null, 'brokerage')
  })

  it('exchangeToken passes the public token through', async () => {
    serviceMock.exchangeToken.mockResolvedValue({ institutionId: 'ins_1', institutionName: 'Chase' })
    const { plaidLinkRouter } = await import('./plaidLink.js')
    const caller = plaidLinkRouter.createCaller({ userId: 'user-1', email: null, jwt: 'jwt-1' })

    const result = await caller.exchangeToken({ publicToken: 'public-token-xyz' })

    expect(serviceMock.exchangeToken).toHaveBeenCalledWith('user-1', 'public-token-xyz')
    expect(result).toEqual({ institutionId: 'ins_1', institutionName: 'Chase' })
  })
})

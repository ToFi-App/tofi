import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * Connections on ToFi's own Plaid key, from linking through removal, with only Plaid and the database
 * faked. Everything between them is real, because the rules live in how those pieces meet.
 */
const creds = { getDecrypted: vi.fn() }
vi.mock('../repositories/plaidCredentialRepository.js', () => ({ plaidCredentialRepository: creds }))

const items = {
  create: vi.fn(),
  delete: vi.fn(),
  listDecryptedTokens: vi.fn(),
  getDecryptedToken: vi.fn(),
  setDisabled: vi.fn(),
  countOnTofiKey: vi.fn(),
}
vi.mock('../repositories/plaidItemRepository.js', () => ({ plaidItemRepository: items }))

const subs = { getActive: vi.fn(), claimTrialConnection: vi.fn(), releaseTrialConnection: vi.fn() }
vi.mock('../repositories/subscriptionRepository.js', () => ({ subscriptionRepository: subs }))

const plaid = {
  linkTokenCreate: vi.fn(),
  itemPublicTokenExchange: vi.fn(),
  itemGet: vi.fn(),
  institutionsGetById: vi.fn(),
  itemRemove: vi.fn(),
  investmentsHoldingsGet: vi.fn(),
  investmentsTransactionsGet: vi.fn(),
  accountsGet: vi.fn(),
}
const createPlaidClient = vi.fn((..._args: unknown[]) => plaid)
vi.mock('../lib/plaid/client.js', () => ({ createPlaidClient }))

const isFeatureEnabled = vi.fn()
vi.mock('../lib/featureFlags.js', async (original) => ({ ...(await original<object>()), isFeatureEnabled }))

const EMAIL = 'user@example.com'

const { plaidLinkService } = await import('./plaidLinkService.js')
const { plaidAccessService } = await import('./plaidAccessService.js')
const { transactionSyncService } = await import('./transactionSyncService.js')
const { accountsRouter } = await import('../routers/accounts.js')
const { investmentsRouter } = await import('../routers/investments.js')
const investments = investmentsRouter.createCaller({ userId: 'user-1', email: null, jwt: 'jwt-1' })
const accounts = accountsRouter.createCaller({ userId: 'user-1', email: null, jwt: 'jwt-1' })

const trial = (bank = 0, brokerage = 0) => ({
  period: 'trial',
  expiresAt: new Date('2027-01-10'),
  willRenew: true,
  trialUsed: { bank, brokerage },
})
const paid = { ...trial(3, 1), period: 'paid' }
const tofiItem = {
  itemId: 'item-old',
  accessToken: 'access-old',
  institutionId: 'ins_1',
  institutionName: 'Fidelity',
  institutionLogo: '',
  usesTofiKey: true,
  kind: 'bank',
}

beforeEach(() => {
  vi.resetAllMocks()
  createPlaidClient.mockReturnValue(plaid)
  vi.stubEnv('TOFI_PLAID_CLIENT_ID', 'tofi-id')
  vi.stubEnv('TOFI_PLAID_SECRET', 'tofi-secret')
  isFeatureEnabled.mockResolvedValue(true)
  creds.getDecrypted.mockResolvedValue(null)
  subs.getActive.mockResolvedValue(trial())
  subs.claimTrialConnection.mockResolvedValue(true)
  items.listDecryptedTokens.mockResolvedValue([])
  plaid.linkTokenCreate.mockResolvedValue({ data: { link_token: 'link-1' } })
  plaid.itemPublicTokenExchange.mockResolvedValue({ data: { access_token: 'access-new', item_id: 'item-new' } })
  plaid.itemGet.mockResolvedValue({ data: { item: { institution_id: 'ins_1', products: ['transactions'] } } })
  plaid.institutionsGetById.mockResolvedValue({ data: { institution: { name: 'Fidelity' } } })
  plaid.itemRemove.mockResolvedValue({})
})
afterEach(() => vi.unstubAllEnvs())

describe('which key a new connection uses', () => {
  it('uses the sandbox everywhere but the production deployment', async () => {
    for (const [env, expected] of [['', 'sandbox'], ['preview', 'sandbox'], ['production', 'production']]) {
      vi.stubEnv('VERCEL_ENV', env)
      await plaidLinkService.createLinkToken('user-1', EMAIL)
      expect(createPlaidClient).toHaveBeenLastCalledWith('tofi-id', 'tofi-secret', expected)
    }
  })

  it("keeps a user with their own key on it, even with a plan", async () => {
    creds.getDecrypted.mockResolvedValue({ clientId: 'own', secret: 's', environment: 'production' })

    await plaidLinkService.createLinkToken('user-1', EMAIL, 'brokerage')

    expect(createPlaidClient).toHaveBeenCalledTimes(1)
    expect(createPlaidClient).toHaveBeenCalledWith('own', 's', 'production')
    expect(plaid.linkTokenCreate).toHaveBeenCalledWith(
      expect.objectContaining({ products: ['transactions'], optional_products: ['investments'] }),
    )
  })

  it('refuses someone with neither a key nor a running plan', async () => {
    subs.getActive.mockResolvedValue(null)
    await expect(plaidLinkService.createLinkToken('user-1', EMAIL)).rejects.toThrow(/No Plaid credentials/)
  })
})

describe('with the subscription-model flag off', () => {
  beforeEach(() => isFeatureEnabled.mockResolvedValue(false))

  it("doesn't open Link on ToFi's key, even for a running trial", async () => {
    await expect(plaidLinkService.createLinkToken('user-1', EMAIL)).rejects.toThrow(/No Plaid credentials/)

    expect(isFeatureEnabled).toHaveBeenCalledWith('subscription-model', { userId: 'user-1', email: EMAIL })
    expect(plaid.linkTokenCreate).not.toHaveBeenCalled()
  })

  it('leaves someone on their own key alone', async () => {
    creds.getDecrypted.mockResolvedValue({ clientId: 'own', secret: 's', environment: 'production' })
    await expect(plaidLinkService.createLinkToken('user-1', EMAIL)).resolves.toEqual({ linkToken: 'link-1' })
  })

  it('still saves a connection that was already being made', async () => {
    await plaidLinkService.exchangeToken('user-1', 'public-1')
    expect(items.create).toHaveBeenCalled()
  })

  it('still reads, repairs and removes the connections that exist', async () => {
    items.listDecryptedTokens.mockResolvedValue([tofiItem])
    items.getDecryptedToken.mockResolvedValue(tofiItem)

    await expect(plaidAccessService.linkedItems('user-1')).resolves.toHaveLength(1)
    await expect(plaidLinkService.createUpdateLinkToken('user-1', 'item-old')).resolves.toEqual({ linkToken: 'link-1' })
    await accounts.disconnectInstitution({ itemId: 'item-old' })
    expect(plaid.itemRemove).toHaveBeenCalledWith({ access_token: 'access-old' })
  })
})

describe('linking', () => {
  it('asks for one product per connection', async () => {
    await plaidLinkService.createLinkToken('user-1', EMAIL, 'bank')
    await plaidLinkService.createLinkToken('user-1', EMAIL, 'brokerage')

    const [bank, brokerage] = plaid.linkTokenCreate.mock.calls.map(([request]) => request)
    expect(bank).toMatchObject({ products: ['transactions'], transactions: { days_requested: 730 } })
    expect(brokerage).toMatchObject({ products: ['investments'] })
    for (const request of [bank, brokerage]) expect(request).not.toHaveProperty('optional_products')
  })

  it('stops a full trial before Link opens, one kind at a time', async () => {
    subs.getActive.mockResolvedValue(trial(3, 0))
    await expect(plaidLinkService.createLinkToken('user-1', EMAIL, 'bank')).rejects.toThrow(/includes 3 bank connections/)
    await expect(plaidLinkService.createLinkToken('user-1', EMAIL, 'brokerage')).resolves.toEqual({ linkToken: 'link-1' })

    subs.getActive.mockResolvedValue(trial(0, 1))
    await expect(plaidLinkService.createLinkToken('user-1', EMAIL, 'brokerage')).rejects.toThrow(/includes 1 investment connection,/)
  })

  it('counts a connection as what Plaid says it is', async () => {
    plaid.itemGet.mockResolvedValue({ data: { item: { institution_id: 'ins_1', products: ['investments'] } } })

    await plaidLinkService.exchangeToken('user-1', 'public-1')

    expect(subs.claimTrialConnection).toHaveBeenCalledWith('user-1', 'brokerage', 1)
    expect(items.create).toHaveBeenCalledWith(expect.objectContaining({ tofiKind: 'brokerage' }))
  })

  it('removes the new connection at Plaid when the last place was just taken', async () => {
    subs.claimTrialConnection.mockResolvedValue(false)

    await expect(plaidLinkService.exchangeToken('user-1', 'public-1')).rejects.toThrow(/Your trial includes/)

    expect(plaid.itemRemove).toHaveBeenCalledWith({ access_token: 'access-new' })
    expect(items.create).not.toHaveBeenCalled()
    expect(subs.releaseTrialConnection).not.toHaveBeenCalled()
  })

  it('gives the place back and removes the connection when saving fails', async () => {
    items.create.mockRejectedValue(new Error('db down'))

    await expect(plaidLinkService.exchangeToken('user-1', 'public-1')).rejects.toThrow('db down')

    expect(subs.releaseTrialConnection).toHaveBeenCalledWith('user-1', 'bank')
    expect(plaid.itemRemove).toHaveBeenCalledWith({ access_token: 'access-new' })
  })

  it("replaces only the same kind at the same institution, on the same key", async () => {
    items.listDecryptedTokens.mockResolvedValue([
      tofiItem,
      { ...tofiItem, itemId: 'item-brokerage', accessToken: 'access-brokerage', kind: 'brokerage' },
      { ...tofiItem, itemId: 'item-own', accessToken: 'access-own', usesTofiKey: false, kind: null },
    ])

    await plaidLinkService.exchangeToken('user-1', 'public-1')

    expect(items.delete.mock.calls).toEqual([['user-1', 'item-old']])
  })

  it('caps a paid user by live connections and leaves the trial count alone', async () => {
    subs.getActive.mockResolvedValue(paid)
    items.countOnTofiKey.mockResolvedValue(19)
    await plaidLinkService.exchangeToken('user-1', 'public-1')
    expect(items.create).toHaveBeenCalled()
    expect(subs.claimTrialConnection).not.toHaveBeenCalled()

    items.countOnTofiKey.mockResolvedValue(20)
    await expect(plaidLinkService.createLinkToken('user-1', EMAIL)).rejects.toThrow(/most connections/)
  })
})

describe('an existing connection', () => {
  it('is read with the key that made it, and hidden once the plan ends', async () => {
    const own = { ...tofiItem, itemId: 'item-own', usesTofiKey: false, kind: null }
    const ownClient = { own: true }
    creds.getDecrypted.mockResolvedValue({ clientId: 'own', secret: 's', environment: 'production' })
    createPlaidClient.mockImplementation((id) => (id === 'own' ? ownClient : plaid) as typeof plaid)
    items.listDecryptedTokens.mockResolvedValue([tofiItem, own])

    const running = await plaidAccessService.linkedItems('user-1')
    expect(running.map((i) => [i.itemId, i.client])).toEqual([['item-old', plaid], ['item-own', ownClient]])

    subs.getActive.mockResolvedValue(null)
    const ended = await plaidAccessService.linkedItems('user-1')
    expect(ended.map((i) => i.itemId)).toEqual(['item-own'])
  })

  it("can be repaired with a full trial, but not after the plan ends", async () => {
    items.getDecryptedToken.mockResolvedValue(tofiItem)
    subs.getActive.mockResolvedValue(trial(3, 1))
    await expect(plaidLinkService.createUpdateLinkToken('user-1', 'item-old')).resolves.toEqual({ linkToken: 'link-1' })
    expect(subs.claimTrialConnection).not.toHaveBeenCalled()

    subs.getActive.mockResolvedValue(null)
    await expect(plaidLinkService.createUpdateLinkToken('user-1', 'item-old')).rejects.toThrow(/plan has ended/)
  })
})

describe('someone using ToFi without a bank', () => {
  it('gets empty lists rather than errors, with no key and no plan', async () => {
    subs.getActive.mockResolvedValue(null)
    await expect(accounts.list()).resolves.toEqual({ accounts: [], itemErrors: [] })
    await expect(transactionSyncService.sync('user-1', {})).resolves.toMatchObject({ added: [], itemErrors: [] })
  })
})

describe('an institution linked as both a bank and a brokerage', () => {
  it('lists each account once, and says which kind of connection it came through', async () => {
    const brokerage = { ...tofiItem, itemId: 'item-inv', accessToken: 'access-inv', kind: 'brokerage' }
    items.listDecryptedTokens.mockResolvedValue([tofiItem, brokerage].map((item) => ({ ...item, createdAt: new Date() })))
    const shared = [
      { account_id: 'checking', type: 'depository', mask: '1', name: 'Checking' },
      { account_id: 'ira', type: 'investment', mask: '2', name: 'IRA' },
    ]
    plaid.accountsGet.mockResolvedValue({ data: { accounts: shared } })

    const { accounts: listed } = await accounts.list()

    expect(listed.map((a) => [a.account_id, a.itemId, a.connectionKind])).toEqual([
      ['checking', 'item-old', 'bank'],
      ['ira', 'item-inv', 'brokerage'],
    ])
  })
})

describe('an investment account shared through a bank connection', () => {
  const account = { itemId: 'item-old', accountId: 'acc-1' }
  const range = { startDate: '2026-01-01', endDate: '2026-02-01' }

  it("never asks Plaid about investments on ToFi's key, since asking can start a second fee", async () => {
    items.listDecryptedTokens.mockResolvedValue([tofiItem])

    await expect(investments.holdings(account)).resolves.toEqual([])
    await expect(investments.activity({ ...account, ...range })).resolves.toEqual({ transactions: [], securities: [] })

    expect(plaid.investmentsHoldingsGet).not.toHaveBeenCalled()
    expect(plaid.investmentsTransactionsGet).not.toHaveBeenCalled()
  })

  it("still asks for a brokerage, and for anything on the user's own key", async () => {
    creds.getDecrypted.mockResolvedValue({ clientId: 'own', secret: 's', environment: 'production' })
    plaid.investmentsHoldingsGet.mockRejectedValue(new Error('asked'))
    plaid.investmentsTransactionsGet.mockRejectedValue(new Error('asked'))

    for (const item of [
      { ...tofiItem, kind: 'brokerage' },
      { ...tofiItem, usesTofiKey: false, kind: null },
    ]) {
      items.listDecryptedTokens.mockResolvedValue([item])
      await expect(investments.holdings(account)).rejects.toThrow()
      await expect(investments.activity({ ...account, ...range })).rejects.toThrow()
    }

    expect(plaid.investmentsHoldingsGet).toHaveBeenCalledTimes(2)
    expect(plaid.investmentsTransactionsGet).toHaveBeenCalledTimes(2)
  })
})

describe('unlinking', () => {
  it("removes a connection on ToFi's key at Plaid, even after the plan ends, without returning a place", async () => {
    items.getDecryptedToken.mockResolvedValue(tofiItem)
    subs.getActive.mockResolvedValue(null)

    await accounts.disconnectInstitution({ itemId: 'item-old' })

    expect(plaid.itemRemove).toHaveBeenCalledWith({ access_token: 'access-old' })
    expect(items.delete).toHaveBeenCalledWith('user-1', 'item-old')
    expect(items.setDisabled).not.toHaveBeenCalled()
    expect(subs.releaseTrialConnection).not.toHaveBeenCalled()
  })

  it("only hides a connection on the user's own key", async () => {
    items.getDecryptedToken.mockResolvedValue({ ...tofiItem, usesTofiKey: false, kind: null })

    await accounts.disconnectInstitution({ itemId: 'item-old' })

    expect(items.setDisabled).toHaveBeenCalledWith('user-1', 'item-old', true)
    expect(plaid.itemRemove).not.toHaveBeenCalled()
  })

  it('keeps the only token when Plaid is down, so billing can still be ended', async () => {
    items.getDecryptedToken.mockResolvedValue(tofiItem)
    plaid.itemRemove.mockRejectedValue(new Error('timeout'))

    await expect(accounts.removeInstitution({ itemId: 'item-old' })).rejects.toThrow(/try again/)
    expect(items.delete).not.toHaveBeenCalled()

    plaid.itemRemove.mockRejectedValue({ response: { data: { error_code: 'ITEM_NOT_FOUND' } } })
    await accounts.removeInstitution({ itemId: 'item-old' })
    expect(items.delete).toHaveBeenCalled()
  })
})

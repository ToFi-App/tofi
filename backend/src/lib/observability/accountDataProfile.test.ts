import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PlaidApi } from 'plaid'

vi.mock('./axiom.js', () => ({ sendToAxiom: vi.fn(async () => {}) }))
const { sendToAxiom } = await import('./axiom.js')
const { reportDataProfile, resetProfileDedupeForTests } = await import('./accountDataProfile.js')
const { DataProfile, accountRef } = await import('./dataProfile.js')

const item = { userId: 'u1', itemId: 'item-1', institutionName: 'Some Brokerage' }
const sent = () => vi.mocked(sendToAxiom).mock.calls.flatMap((c) => c[0] as Array<Record<string, unknown>>)

function profile() {
  const p = new DataProfile('investments.transactions')
  p.noteAccount('acc-1', { type: 'investment', subtype: 'ira' })
  return p
}

describe('reportDataProfile', () => {
  beforeEach(() => resetProfileDedupeForTests())
  afterEach(() => vi.clearAllMocks())
  vi.spyOn(console, 'warn').mockImplementation(() => {})

  it('sends a profile for a healthy item', async () => {
    await reportDataProfile({ ...item, profile: profile(), variant: 'overlap' })
    const [event] = sent()
    expect(event).toMatchObject({ diagnostic: 'account-data-profile', source: 'investments.transactions', variant: 'overlap', accountCount: 1 })
  })

  it('sends each item, source and variant at most once a day', async () => {
    await reportDataProfile({ ...item, profile: profile(), variant: 'overlap' })
    await reportDataProfile({ ...item, profile: profile(), variant: 'overlap' })
    await reportDataProfile({ ...item, profile: profile(), variant: 'full' })
    await reportDataProfile({ ...item, itemId: 'item-2', profile: profile(), variant: 'overlap' })
    expect(sent().map((e) => `${e.itemId}:${e.variant}`)).toEqual(['item-1:overlap', 'item-1:full', 'item-2:overlap'])
  })

  it('keeps per-account profiles apart, naming the account by its hash only', async () => {
    const activity = () => new DataProfile('investments.activity')
    await reportDataProfile({ ...item, profile: activity(), variant: 'account', accountId: 'acc-1' })
    await reportDataProfile({ ...item, profile: activity(), variant: 'account', accountId: 'acc-2' })
    await reportDataProfile({ ...item, profile: activity(), variant: 'account', accountId: 'acc-1' })
    expect(sent().map((e) => e.account)).toEqual([accountRef('acc-1'), accountRef('acc-2')])
    expect(JSON.stringify(sent())).not.toContain('acc-1')
  })

  it("sends the item's status once a day alongside its first profile", async () => {
    const itemGet = vi.fn().mockResolvedValue({
      data: {
        item: { products: ['transactions'], billed_products: ['transactions', 'investments'], consented_products: ['investments', 'transactions'], available_products: [], error: null },
        status: { investments: { last_successful_update: new Date(Date.now() - 5 * 3_600_000).toISOString() } },
      },
    })
    const plaid = { client: { itemGet } as unknown as PlaidApi, accessToken: 'token-1' }
    await reportDataProfile({ ...item, profile: profile(), variant: 'overlap', plaid })
    await reportDataProfile({ ...item, profile: profile(), variant: 'full', plaid })
    expect(itemGet).toHaveBeenCalledTimes(1)
    const status = sent().find((e) => e.diagnostic === 'plaid-item-status')
    expect(status).toMatchObject({
      consentedProducts: ['investments', 'transactions'],
      itemErrorCode: 'none',
      investmentsLastSuccessHoursAgo: 5,
      transactionsLastSuccessHoursAgo: null,
    })
    expect(JSON.stringify(status)).not.toContain('token-1')
  })

  it('never throws when the status lookup fails', async () => {
    const plaid = { client: { itemGet: vi.fn().mockRejectedValue(new Error('down')) } as unknown as PlaidApi, accessToken: 't' }
    await expect(reportDataProfile({ ...item, profile: profile(), variant: 'overlap', plaid })).resolves.toBeUndefined()
    expect(sent().map((e) => e.diagnostic)).toEqual(['account-data-profile'])
  })
})

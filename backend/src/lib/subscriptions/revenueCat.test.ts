import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchPlan } from './revenueCat.js'

const fetchMock = vi.fn()
const NOW = new Date('2027-01-10T00:00:00Z')
const at = (iso: string) => Date.parse(iso)
const answer = (status: number, body: unknown) => ({ ok: status < 400, status, json: async () => body })

const running = {
  status: 'active',
  gives_access: true,
  auto_renewal_status: 'will_renew',
  current_period_ends_at: at('2027-02-01T00:00:00Z') as number | null,
  entitlements: { items: [{ lookup_key: 'plan' }] },
}
const subscriptions = (...changes: Array<Partial<typeof running>>) =>
  fetchMock.mockResolvedValue(answer(200, { items: changes.map((change) => ({ ...running, ...change })) }))

beforeEach(() => {
  vi.useFakeTimers({ now: NOW })
  vi.stubGlobal('fetch', fetchMock)
  vi.stubEnv('REVENUECAT_SECRET_KEY', 'sk_test')
  vi.stubEnv('REVENUECAT_PROJECT_ID', 'proj1')
})
afterEach(() => {
  vi.useRealTimers()
  vi.resetAllMocks()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('fetchPlan', () => {
  it("asks for the user's subscriptions with the secret key", async () => {
    subscriptions({})
    await fetchPlan('user-1')
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.revenuecat.com/v2/projects/proj1/customers/user-1/subscriptions?limit=100',
      expect.objectContaining({ headers: { Authorization: 'Bearer sk_test' } }),
    )
  })

  it('reads a running trial', async () => {
    subscriptions({ status: 'trialing' })
    await expect(fetchPlan('user-1')).resolves.toEqual({
      period: 'trial',
      expiresAt: new Date('2027-02-01T00:00:00Z'),
      willRenew: true,
    })
  })

  it('reads a paid plan, and one set to stop', async () => {
    subscriptions({})
    await expect(fetchPlan('user-1')).resolves.toMatchObject({ period: 'paid', willRenew: true })
    subscriptions({ auto_renewal_status: 'will_not_renew' })
    await expect(fetchPlan('user-1')).resolves.toMatchObject({ period: 'paid', willRenew: false })
  })

  it("keeps access past the end date while Apple's grace period runs", async () => {
    subscriptions({ status: 'in_grace_period', current_period_ends_at: at('2027-01-09T00:00:00Z') })
    const plan = await fetchPlan('user-1')
    expect(plan!.expiresAt!.getTime()).toBeGreaterThan(NOW.getTime())
    // It could have been a trial or a paid month that failed to renew.
    expect(plan!.period).toBeNull()
  })

  it('gives an ended plan its end date, without guessing whether it was a trial', async () => {
    subscriptions({ status: 'expired', gives_access: false, current_period_ends_at: at('2027-01-05T00:00:00Z') })
    await expect(fetchPlan('user-1')).resolves.toEqual({
      period: null,
      expiresAt: new Date('2027-01-05T00:00:00Z'),
      willRenew: false,
    })
  })

  it('has no end date for a plan cut short, as by a refund', async () => {
    subscriptions({ status: 'expired', gives_access: false })
    await expect(fetchPlan('user-1')).resolves.toMatchObject({ expiresAt: null, willRenew: false })
  })

  it('prefers the subscription that gives access, then the one that ends last', async () => {
    subscriptions(
      { status: 'expired', gives_access: false, current_period_ends_at: at('2027-03-01T00:00:00Z') },
      { current_period_ends_at: at('2027-01-20T00:00:00Z') },
      { current_period_ends_at: at('2027-01-25T00:00:00Z') },
    )
    await expect(fetchPlan('user-1')).resolves.toMatchObject({ expiresAt: new Date('2027-01-25T00:00:00Z') })
  })

  it('never ends a plan given by hand with no end date', async () => {
    subscriptions({ current_period_ends_at: null })
    expect((await fetchPlan('user-1'))!.expiresAt!.getFullYear()).toBeGreaterThan(2100)
  })

  it('returns null for someone with nothing that unlocks the plan', async () => {
    subscriptions()
    await expect(fetchPlan('user-1')).resolves.toBeNull()
    subscriptions({ entitlements: { items: [{ lookup_key: 'other' }] } })
    await expect(fetchPlan('user-1')).resolves.toBeNull()
  })

  it('returns null for someone RevenueCat has never seen, once it is sure the project is right', async () => {
    fetchMock.mockResolvedValueOnce(answer(404, {})).mockResolvedValueOnce(answer(200, { items: [] }))
    await expect(fetchPlan('user-1')).resolves.toBeNull()
    expect(fetchMock).toHaveBeenLastCalledWith(
      'https://api.revenuecat.com/v2/projects/proj1/customers?limit=1',
      expect.anything(),
    )
  })

  // "Never subscribed" ends a plan, so a failure must never read as that.
  it('throws when RevenueCat fails, sends something unexpected, or is set up wrong', async () => {
    fetchMock.mockResolvedValue(answer(503, {}))
    await expect(fetchPlan('user-1')).rejects.toThrow('503')
    fetchMock.mockResolvedValue(answer(404, {}))
    await expect(fetchPlan('user-1')).rejects.toThrow('404')
    fetchMock.mockResolvedValue(answer(200, {}))
    await expect(fetchPlan('user-1')).rejects.toThrow()
    vi.stubEnv('REVENUECAT_PROJECT_ID', '')
    await expect(fetchPlan('user-1')).rejects.toThrow('REVENUECAT_PROJECT_ID')
    vi.stubEnv('REVENUECAT_SECRET_KEY', '')
    await expect(fetchPlan('user-1')).rejects.toThrow('REVENUECAT_SECRET_KEY')
  })
})

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchPlan } from './revenueCat.js'

const fetchMock = vi.fn()

function customer(subscription: object, entitlement: object = {}) {
  fetchMock.mockResolvedValue({
    ok: true,
    json: async () => ({
      subscriber: {
        entitlements: {
          plan: { expires_date: '2027-02-01T00:00:00Z', grace_period_expires_date: null, product_identifier: 'monthly', ...entitlement },
        },
        subscriptions: {
          monthly: { period_type: 'normal', unsubscribe_detected_at: null, refunded_at: null, ...subscription },
        },
      },
    }),
  })
}

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
  vi.stubEnv('REVENUECAT_SECRET_KEY', 'sk_test')
})
afterEach(() => {
  vi.resetAllMocks()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('fetchPlan', () => {
  it('asks RevenueCat for the user with the secret key', async () => {
    customer({})
    await fetchPlan('user-1')
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.revenuecat.com/v1/subscribers/user-1',
      expect.objectContaining({ headers: { Authorization: 'Bearer sk_test' } }),
    )
  })

  it('reads a running trial', async () => {
    customer({ period_type: 'trial' })
    await expect(fetchPlan('user-1')).resolves.toEqual({
      period: 'trial',
      expiresAt: new Date('2027-02-01T00:00:00Z'),
      willRenew: true,
    })
  })

  it('reads a paid plan, and one set to stop', async () => {
    customer({})
    await expect(fetchPlan('user-1')).resolves.toMatchObject({ period: 'paid', willRenew: true })
    customer({ unsubscribe_detected_at: '2027-01-15T00:00:00Z' })
    await expect(fetchPlan('user-1')).resolves.toMatchObject({ period: 'paid', willRenew: false })
  })

  it("keeps access through Apple's grace period while a payment is retried", async () => {
    customer({}, { grace_period_expires_date: '2027-02-17T00:00:00Z' })
    await expect(fetchPlan('user-1')).resolves.toMatchObject({ expiresAt: new Date('2027-02-17T00:00:00Z') })
  })

  it('ends a refunded plan when it was refunded', async () => {
    customer({ refunded_at: '2027-01-20T00:00:00Z' })
    await expect(fetchPlan('user-1')).resolves.toMatchObject({ expiresAt: new Date('2027-01-20T00:00:00Z'), willRenew: false })
  })

  it('returns null for someone who never subscribed', async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ subscriber: { entitlements: {}, subscriptions: {} } }) })
    await expect(fetchPlan('user-1')).resolves.toBeNull()
  })

  // "Never subscribed" ends a plan, so a failure must never read as that.
  it('throws when RevenueCat fails, sends something unexpected, or has no key', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 503 })
    await expect(fetchPlan('user-1')).rejects.toThrow('503')
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({}) })
    await expect(fetchPlan('user-1')).rejects.toThrow()
    vi.stubEnv('REVENUECAT_SECRET_KEY', '')
    await expect(fetchPlan('user-1')).rejects.toThrow('REVENUECAT_SECRET_KEY')
  })
})

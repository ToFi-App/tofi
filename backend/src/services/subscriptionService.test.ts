import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const subs = { get: vi.fn(), save: vi.fn(), endNow: vi.fn(), carryTrialCounts: vi.fn() }
vi.mock('../repositories/subscriptionRepository.js', () => ({ subscriptionRepository: subs }))
const items = { countOnTofiKeyByKind: vi.fn() }
vi.mock('../repositories/plaidItemRepository.js', () => ({ plaidItemRepository: items }))
const creds = { getMasked: vi.fn() }
vi.mock('../repositories/plaidCredentialRepository.js', () => ({ plaidCredentialRepository: creds }))
const fetchPlan = vi.fn()
vi.mock('../lib/subscriptions/revenueCat.js', () => ({ fetchPlan }))

const { subscriptionService } = await import('./subscriptionService.js')

const A = '11111111-1111-4111-8111-111111111111'
const B = '22222222-2222-4222-8222-222222222222'
const NOW = new Date('2027-01-10T00:00:00Z')
const trial = { period: 'trial', expiresAt: new Date('2027-01-20T00:00:00Z'), willRenew: true, trialUsed: { bank: 2, brokerage: 1 } }

beforeEach(() => {
  vi.resetAllMocks()
  vi.useFakeTimers({ now: NOW })
  subs.get.mockResolvedValue(null)
  items.countOnTofiKeyByKind.mockResolvedValue({ bank: 0, brokerage: 0 })
  creds.getMasked.mockResolvedValue(null)
})
afterEach(() => vi.useRealTimers())

describe('refresh', () => {
  it('saves what RevenueCat says', async () => {
    const plan = { period: 'paid', expiresAt: NOW, willRenew: true }
    fetchPlan.mockResolvedValue(plan)
    await subscriptionService.refresh(A)
    expect(subs.save).toHaveBeenCalledWith(A, plan)
  })

  it("keeps what kind of plan it was when RevenueCat can't tell", async () => {
    const ended = new Date('2027-01-09T00:00:00Z')
    fetchPlan.mockResolvedValue({ period: null, expiresAt: ended, willRenew: false })
    subs.get.mockResolvedValue({ ...trial, period: 'paid', expiresAt: ended })
    await subscriptionService.refresh(A)
    expect(subs.save).toHaveBeenLastCalledWith(A, { period: 'paid', expiresAt: ended, willRenew: false })
    // Nothing saved to go by: the trial's limits are the safe ones.
    subs.get.mockResolvedValue(null)
    await subscriptionService.refresh(A)
    expect(subs.save).toHaveBeenLastCalledWith(A, { period: 'trial', expiresAt: ended, willRenew: false })
  })

  it('ends a plan cut short now, and keeps that date when asked again', async () => {
    fetchPlan.mockResolvedValue({ period: null, expiresAt: null, willRenew: false })
    subs.get.mockResolvedValue(trial)
    await subscriptionService.refresh(A)
    expect(subs.save).toHaveBeenLastCalledWith(A, { period: 'trial', expiresAt: NOW, willRenew: false })
    // Moving it each day would put off removing the connections forever.
    const endedBefore = new Date('2027-01-07T00:00:00Z')
    subs.get.mockResolvedValue({ ...trial, expiresAt: endedBefore })
    await subscriptionService.refresh(A)
    expect(subs.save).toHaveBeenLastCalledWith(A, { period: 'trial', expiresAt: endedBefore, willRenew: false })
  })

  it('counts access past the end date, so a failed payment still gets its days before removal', async () => {
    fetchPlan.mockResolvedValue({ period: null, expiresAt: new Date('2026-12-25T00:00:00Z'), willRenew: false })
    subs.get.mockResolvedValue({ ...trial, period: 'paid', expiresAt: new Date('2027-01-12T00:00:00Z') })
    await subscriptionService.refresh(A)
    expect(subs.save).toHaveBeenLastCalledWith(A, { period: 'paid', expiresAt: NOW, willRenew: false })
  })

  it('ends a plan RevenueCat no longer has for this account', async () => {
    fetchPlan.mockResolvedValue(null)
    await subscriptionService.refresh(A)
    expect(subs.endNow).toHaveBeenCalledWith(A)
  })

  it('changes nothing when RevenueCat fails', async () => {
    fetchPlan.mockRejectedValue(new Error('503'))
    await expect(subscriptionService.refresh(A)).rejects.toThrow()
    expect(subs.save).not.toHaveBeenCalled()
    expect(subs.endNow).not.toHaveBeenCalled()
  })
})

describe('handleEvent', () => {
  beforeEach(() => fetchPlan.mockResolvedValue({ period: 'trial', expiresAt: NOW, willRenew: true }))

  it('refreshes each ToFi user the event names once, and skips anonymous ids', async () => {
    await subscriptionService.handleEvent({
      type: 'RENEWAL',
      app_user_id: A,
      original_app_user_id: '$RCAnonymousID:abc',
      aliases: [A, '$RCAnonymousID:abc'],
    })
    expect(fetchPlan.mock.calls).toEqual([[A]])
  })

  it('refreshes both sides of a transfer, taking the used-up trial connections along', async () => {
    await subscriptionService.handleEvent({ type: 'TRANSFER', transferred_from: [A], transferred_to: [B] })
    expect(fetchPlan.mock.calls.map(([id]) => id).sort()).toEqual([A, B])
    expect(subs.carryTrialCounts).toHaveBeenCalledWith(A, B)
    // After B's row exists, or there would be nothing to carry them to.
    expect(subs.carryTrialCounts.mock.invocationCallOrder[0]).toBeGreaterThan(Math.max(...subs.save.mock.invocationCallOrder))
  })

  it('accepts a test event that names nobody', async () => {
    await expect(subscriptionService.handleEvent({ type: 'TEST' })).resolves.toBeUndefined()
  })
})

describe('overview', () => {
  it('shows a new user the trial they could have', async () => {
    await expect(subscriptionService.overview(A)).resolves.toEqual({
      ownKeys: false,
      plan: null,
      connections: { bank: { used: 0, limit: 3 }, brokerage: { used: 0, limit: 1 } },
    })
  })

  it('counts every trial connection ever made', async () => {
    subs.get.mockResolvedValue(trial)
    const overview = await subscriptionService.overview(A)
    expect(overview.plan).toEqual({
      period: 'trial', active: true, expiresAt: '2027-01-20T00:00:00.000Z', willRenew: true, connectionsRemovedAt: null,
    })
    expect(overview.connections).toEqual({ bank: { used: 2, limit: 3 }, brokerage: { used: 1, limit: 1 } })
  })

  it('shows no limit on a paid plan, only what is connected', async () => {
    subs.get.mockResolvedValue({ ...trial, period: 'paid' })
    items.countOnTofiKeyByKind.mockResolvedValue({ bank: 5, brokerage: 2 })
    const overview = await subscriptionService.overview(A)
    expect(overview.connections).toEqual({ bank: { used: 5, limit: null }, brokerage: { used: 2, limit: null } })
  })

  it('says when the connections of an ended plan go, if there are any', async () => {
    subs.get.mockResolvedValue({ ...trial, expiresAt: new Date('2027-01-09T00:00:00Z') })
    await expect(subscriptionService.overview(A)).resolves.toMatchObject({ plan: { active: false, connectionsRemovedAt: null } })
    items.countOnTofiKeyByKind.mockResolvedValue({ bank: 1, brokerage: 0 })
    await expect(subscriptionService.overview(A)).resolves.toMatchObject({
      plan: { active: false, connectionsRemovedAt: '2027-01-12T00:00:00.000Z' },
    })
  })

  it('reports own keys', async () => {
    creds.getMasked.mockResolvedValue({ clientId: 'own' })
    await expect(subscriptionService.overview(A)).resolves.toMatchObject({ ownKeys: true })
  })
})

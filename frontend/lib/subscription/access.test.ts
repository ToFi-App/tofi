import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { connectionAccess, daysUntil, keepsCharging, lockedReason, planDate, planNextStep, unlinkWarning, trialLength, usageLabel } from './access'

const plan = { period: 'trial' as const, active: true, expiresAt: '2027-01-10T12:00:00Z', willRenew: true, connectionsRemovedAt: null }
const overview = {
  ownKeys: false,
  plan,
  connections: { bank: { used: 2, limit: 3 }, brokerage: { used: 1, limit: 1 } },
}

beforeEach(() => void vi.useFakeTimers({ now: new Date('2026-12-26T12:00:00Z') }))
afterEach(() => void vi.useRealTimers())

describe('connectionAccess', () => {
  it('works as before with the flag off, whatever the plan', () => {
    expect(connectionAccess(false, overview)).toBe('own-keys')
  })
  it('keeps someone with their own keys on them', () => {
    expect(connectionAccess(true, { ...overview, ownKeys: true })).toBe('own-keys')
  })
  it('needs a running plan otherwise', () => {
    expect(connectionAccess(true, overview)).toBe('plan')
    expect(connectionAccess(true, { ...overview, plan: { ...plan, active: false } })).toBe('none')
    expect(connectionAccess(true, { ...overview, plan: null })).toBe('none')
    expect(connectionAccess(true, undefined)).toBe('none')
  })
})

describe('limits', () => {
  it('says how many are used, and nothing on a paid plan', () => {
    expect(usageLabel('bank', overview.connections.bank)).toBe('2 of 3 banks used')
    expect(usageLabel('brokerage', overview.connections.brokerage)).toBe('1 of 1 investment account used')
    expect(usageLabel('bank', { used: 7, limit: null })).toBeNull()
  })
  it('says when more come, only once they are used up', () => {
    expect(lockedReason(overview.connections.bank, plan)).toBeNull()
    expect(lockedReason(overview.connections.brokerage, plan)).toBe('More available when your plan starts January 10')
    expect(lockedReason({ used: 7, limit: null }, plan)).toBeNull()
  })
  it("doesn't promise a plan that is set to stop", () => {
    expect(lockedReason(overview.connections.brokerage, { ...plan, willRenew: false })).toBe('More available on a paid plan')
  })
})

describe('unlinkWarning', () => {
  it('says a trial connection is gone for good', () => {
    expect(unlinkWarning('Chase', plan)).toBe('You won’t get this connection back during your trial, and Chase’s accounts leave ToFi.')
  })
  it('says a paid one has to be linked again', () => {
    expect(unlinkWarning('Chase', { ...plan, period: 'paid' })).toBe('Chase’s accounts leave ToFi. You’ll need to link it again to get them back.')
  })
})

it('says how long a trial is', () => {
  expect([14, 7, 3, 1].map(trialLength)).toEqual(['2 weeks', '1 week', '3 days', '1 day'])
})

it('writes dates without the year', () => {
  expect(planDate('2027-01-10T12:00:00Z')).toBe('January 10')
  // An annual plan can renew on today's date next year.
  expect(planDate('2027-12-26T12:00:00Z')).toBe('December 26, 2027')
})

describe('planNextStep', () => {
  it('gives the date a trial turns into a paid plan, or ends', () => {
    expect(planNextStep(plan)).toBe('Paid plan starts January 10')
    expect(planNextStep({ ...plan, willRenew: false })).toBe('Ends January 10')
  })
  it('counts calendar days, down to today', () => {
    const endingAt = (date: Date) => planNextStep({ ...plan, period: 'paid', willRenew: false, expiresAt: date.toISOString() })
    vi.setSystemTime(new Date(2026, 11, 26, 22))
    expect(endingAt(new Date(2026, 11, 27, 1))).toBe('Ending in 1 day')
    expect(endingAt(new Date(2026, 11, 28, 23))).toBe('Ending in 2 days')
    expect(endingAt(new Date(2026, 11, 26, 23))).toBe('Ending today')
  })
  it('says when a paid plan renews, or how long a cancelled one lasts', () => {
    const paid = { ...plan, period: 'paid' as const }
    expect(planNextStep(paid)).toBe('Renews on January 10')
    expect(planNextStep({ ...paid, willRenew: false })).toBe('Ending in 15 days')
  })
})

it('counts the days left, never below none', () => {
  expect(daysUntil('2027-01-10T12:00:00Z')).toBe(15)
  expect(daysUntil('2026-12-20T12:00:00Z')).toBe(0)
})

describe('keepsCharging', () => {
  it('is only a running plan Apple will renew', () => {
    expect(keepsCharging(plan)).toBe(true)
    expect(keepsCharging({ ...plan, willRenew: false })).toBe(false)
    expect(keepsCharging({ ...plan, active: false })).toBe(false)
    expect(keepsCharging(null)).toBe(false)
  })
})

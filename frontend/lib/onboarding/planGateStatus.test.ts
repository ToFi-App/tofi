import { describe, expect, it } from 'vitest'
import { planGateStatus, type PlanGateInput } from './planGateStatus'

const fresh: PlanGateInput = {
  subscriptionLoading: false,
  subscriptionFailed: false,
  hasPlan: false,
  categoriesLoading: false,
  categoriesFailed: false,
  categoryCount: 0,
  accountsLoading: false,
  accountsFailed: false,
  hasLinkedAccount: false,
}

describe('planGateStatus', () => {
  it('offers the trial to a new user', () => {
    expect(planGateStatus(fresh)).toBe('needs-plan')
  })
  it('asks for a bank once the trial runs, then sets up categories', () => {
    expect(planGateStatus({ ...fresh, hasPlan: true })).toBe('needs-link')
    expect(planGateStatus({ ...fresh, hasPlan: true, hasLinkedAccount: true })).toBe('needs-seeding')
  })
  // Categories are the last step, so having them means onboarding was finished, "Not now" included.
  it('lets anyone who finished onboarding in, with or without a plan or a bank', () => {
    expect(planGateStatus({ ...fresh, categoryCount: 12 })).toBe('ready')
    expect(planGateStatus({ ...fresh, categoryCount: 12, subscriptionLoading: true, accountsLoading: true })).toBe('ready')
  })
  it('waits for what it needs to decide', () => {
    expect(planGateStatus({ ...fresh, categoriesLoading: true })).toBe('loading')
    expect(planGateStatus({ ...fresh, subscriptionLoading: true })).toBe('loading')
    expect(planGateStatus({ ...fresh, hasPlan: true, accountsLoading: true })).toBe('loading')
    expect(planGateStatus({ ...fresh, accountsLoading: true })).toBe('needs-plan')
  })
  it('never starts setup over because something could not be loaded', () => {
    expect(planGateStatus({ ...fresh, categoriesFailed: true })).toBe('unreachable')
    expect(planGateStatus({ ...fresh, subscriptionFailed: true })).toBe('unreachable')
    expect(planGateStatus({ ...fresh, hasPlan: true, accountsFailed: true })).toBe('unreachable')
    expect(planGateStatus({ ...fresh, categoryCount: 12, subscriptionFailed: true, accountsFailed: true })).toBe('ready')
  })
})

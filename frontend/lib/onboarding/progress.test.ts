import { describe, expect, it } from 'vitest'
import { onboardingProgress } from './progress'

describe('onboardingProgress', () => {
  it('counts all three steps for someone setting up their own Plaid keys', () => {
    expect([1, 2, 3].map((step) => onboardingProgress(step as 1 | 2 | 3, 'own-keys'))).toEqual([
      { current: 1, total: 3 },
      { current: 2, total: 3 },
      { current: 3, total: 3 },
    ])
  })
  it('counts only connecting and setting up once a plan is running', () => {
    expect(onboardingProgress(2, 'plan')).toEqual({ current: 1, total: 2 })
    expect(onboardingProgress(3, 'plan')).toEqual({ current: 2, total: 2 })
  })
  it('shows none on the paywall, or to someone who went on without a plan', () => {
    expect(onboardingProgress(1, 'none')).toBeNull()
    expect(onboardingProgress(1, 'plan')).toBeNull()
    expect(onboardingProgress(3, 'none')).toBeNull()
  })
})

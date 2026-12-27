export type PlanGateStatus = 'loading' | 'needs-plan' | 'needs-link' | 'needs-seeding' | 'ready'

export interface PlanGateInput {
  subscriptionLoading: boolean
  /** A trial or paid plan is running. */
  hasPlan: boolean
  categoriesLoading: boolean
  categoryCount: number
  accountsLoading: boolean
  /** Some connection exists, even one that failed to load. */
  hasLinkedAccount: boolean
}

/**
 * Where someone without their own Plaid keys belongs in onboarding. A plan and a bank are both
 * optional ("Not now"), so what marks it finished is having categories, the last step.
 */
export function planGateStatus(input: PlanGateInput): PlanGateStatus {
  if (input.categoriesLoading) return 'loading'
  if (input.categoryCount > 0) return 'ready'
  if (input.subscriptionLoading) return 'loading'
  if (!input.hasPlan) return 'needs-plan'
  if (input.accountsLoading) return 'loading'
  return input.hasLinkedAccount ? 'needs-seeding' : 'needs-link'
}

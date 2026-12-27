export type PlanGateStatus = 'loading' | 'unreachable' | 'needs-plan' | 'needs-link' | 'needs-seeding' | 'ready'

export interface PlanGateInput {
  subscriptionLoading: boolean
  /** Each `Failed`: the request failed and there is no earlier answer to go by. */
  subscriptionFailed: boolean
  /** A trial or paid plan is running. */
  hasPlan: boolean
  categoriesLoading: boolean
  categoriesFailed: boolean
  categoryCount: number
  accountsLoading: boolean
  accountsFailed: boolean
  /** Some connection exists, even one that failed to load. */
  hasLinkedAccount: boolean
}

/**
 * Where someone without their own Plaid keys belongs in onboarding. A plan and a bank are both
 * optional ("Not now"), so what marks it finished is having categories, the last step.
 */
export function planGateStatus(input: PlanGateInput): PlanGateStatus {
  if (input.categoriesLoading) return 'loading'
  // Not a new user as far as anyone knows, so never the trial.
  if (input.categoriesFailed) return 'unreachable'
  if (input.categoryCount > 0) return 'ready'
  if (input.subscriptionLoading) return 'loading'
  if (input.subscriptionFailed) return 'unreachable'
  if (!input.hasPlan) return 'needs-plan'
  if (input.accountsLoading) return 'loading'
  if (input.accountsFailed) return 'unreachable'
  return input.hasLinkedAccount ? 'needs-seeding' : 'needs-link'
}

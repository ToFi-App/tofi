import { PAID_CONNECTION_CAP, TRIAL_LIMITS, type ConnectionKind } from '../lib/subscriptions/limits.js'
import { plaidItemRepository } from '../repositories/plaidItemRepository.js'
import { subscriptionRepository, type Subscription } from '../repositories/subscriptionRepository.js'
import { preconditionError } from '../trpc/errors.js'

function trialLimitError(kind: ConnectionKind) {
  const limit = TRIAL_LIMITS[kind]
  const noun = kind === 'bank' ? 'bank connection' : 'investment connection'
  return preconditionError(
    `Your trial includes ${limit} ${noun}${limit === 1 ? '' : 's'}, and you've used ${limit === 1 ? 'it' : 'them all'}. More are available when your plan starts.`,
  )
}

/** How many connections a user may make on ToFi's key. */
export const connectionLimitService = {
  /** Throws when there is no room for another connection of this kind. Counts nothing. */
  async assertRoom(userId: string, subscription: Subscription, kind: ConnectionKind): Promise<void> {
    if (subscription.period === 'trial') {
      if (subscription.trialUsed[kind] >= TRIAL_LIMITS[kind]) throw trialLimitError(kind)
      return
    }
    if ((await plaidItemRepository.countOnTofiKey(userId)) >= PAID_CONNECTION_CAP) {
      throw preconditionError("You've reached the most connections an account can have. Contact support if you need more.")
    }
  },

  /** Takes a place for a connection that is about to be saved. Returns how to give it back if saving fails. */
  async claim(userId: string, subscription: Subscription, kind: ConnectionKind): Promise<() => Promise<void>> {
    if (subscription.period === 'paid') {
      await connectionLimitService.assertRoom(userId, subscription, kind)
      return async () => {}
    }
    if (!(await subscriptionRepository.claimTrialConnection(userId, kind, TRIAL_LIMITS[kind]))) throw trialLimitError(kind)
    return () => subscriptionRepository.releaseTrialConnection(userId, kind)
  },
}

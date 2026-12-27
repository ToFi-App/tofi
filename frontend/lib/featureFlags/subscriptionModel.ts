import { useFeatureFlag } from './useFeatureFlag'

/**
 * Hosted bank connections with a trial and a monthly plan, and the handling of slow or partial
 * brokerage data that goes with them. The backend checks the same flag for what it must refuse.
 */
export const SUBSCRIPTION_MODEL_FLAG = 'subscription-model'

export function useSubscriptionModel(): boolean {
  return useFeatureFlag(SUBSCRIPTION_MODEL_FLAG)
}

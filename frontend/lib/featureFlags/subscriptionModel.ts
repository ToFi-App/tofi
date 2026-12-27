import { SUBSCRIPTION_MODEL_FLAG } from './flags'
import { useFeatureFlag } from './useFeatureFlag'

export function useSubscriptionModel(): boolean {
  return useFeatureFlag(SUBSCRIPTION_MODEL_FLAG)
}

import { NEW_TABS_FLAG } from './flags'
import { useFeatureFlag } from './useFeatureFlag'

export function useNewTabs(): boolean {
  return useFeatureFlag(NEW_TABS_FLAG)
}

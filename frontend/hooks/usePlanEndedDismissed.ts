import { useMMKVString } from 'react-native-mmkv'
import { PLAN_ENDED_DISMISSED_KEY, preferences } from '@/lib/storage/preferences'
import type { Plan } from '@/lib/subscription/access'

/**
 * Whether Net Worth's notice that this plan ended was closed. Remembered by when the plan ended, so
 * closing it is for good, but a later plan that ends is still announced.
 */
export function usePlanEndedDismissed(plan: Plan | null | undefined) {
  const [dismissedEnd, setDismissedEnd] = useMMKVString(PLAN_ENDED_DISMISSED_KEY, preferences)
  const end = plan ? new Date(plan.expiresAt).toISOString() : null

  return {
    isDismissed: end !== null && dismissedEnd === end,
    dismiss: () => {
      if (end) setDismissedEnd(end)
    },
  }
}

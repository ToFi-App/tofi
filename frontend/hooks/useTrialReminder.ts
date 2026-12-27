import { useEffect } from 'react'
import { useSubscription } from '@/hooks/useSubscription'
import { syncTrialReminder } from '@/lib/subscription/trialReminder'

/** Follows the plan while the app is open, so cancelling in Apple's settings takes the reminder with it. */
export function useTrialReminder(): void {
  const { overview } = useSubscription()
  useEffect(() => {
    // Only a loaded answer: not knowing the plan is no reason to drop a reminder.
    if (overview) void syncTrialReminder(overview.plan, { canPrompt: false })
  }, [overview])
}

import * as Notifications from 'expo-notifications'
import { ensureNotificationPermission } from '@/lib/notifications/permission'
import { reportError } from '@/lib/observability/log'
import { planDate, type Plan } from '@/lib/subscription/access'

/** The one reminder there can be; scheduling it again replaces it. */
const REMINDER_ID = 'trial-ending'

const DAY_MS = 24 * 60 * 60 * 1000

/** Two days before the first charge: Apple needs a cancellation at least a day ahead. */
export function trialReminderDate(trialEnds: Date): Date {
  return new Date(trialEnds.getTime() - 2 * DAY_MS)
}

/** Takes the reminder back, as when someone signs out and the phone is no longer theirs. Never throws. */
export async function cancelTrialReminder(): Promise<void> {
  try {
    await Notifications.cancelScheduledNotificationAsync(REMINDER_ID)
  } catch (err) {
    reportError('trial-reminder', err)
  }
}

/**
 * Keeps this phone's reminder in step with the plan: there while a trial is on its way to a first
 * charge, gone once it's cancelled, paid or over. Never throws, since it runs right after a purchase.
 */
export async function syncTrialReminder(
  plan: Pick<Plan, 'period' | 'active' | 'willRenew' | 'expiresAt'> | null,
  { canPrompt }: { canPrompt: boolean },
): Promise<void> {
  if (!plan?.active || plan.period !== 'trial' || !plan.willRenew) return cancelTrialReminder()

  const ends = new Date(plan.expiresAt)
  const date = trialReminderDate(ends)
  if (date.getTime() <= Date.now()) return
  try {
    if (!(await ensureNotificationPermission({ canPrompt }))) return
    await Notifications.scheduleNotificationAsync({
      identifier: REMINDER_ID,
      content: {
        title: `Your free trial ends ${planDate(ends)}`,
        body: `Your plan starts then. To avoid being charged, cancel by ${planDate(new Date(ends.getTime() - DAY_MS))}.`,
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date },
    })
  } catch (err) {
    reportError('trial-reminder', err)
  }
}

import { Alert } from 'react-native'
import { reportError } from '@/lib/observability/log'
import { haptics } from '@/lib/ui/haptics'

/**
 * Sends writes whose screen has already closed as though they succeeded.
 *
 * By the time one fails there is no form left to show the error on, and the user may be anywhere in
 * the app, so it is an alert. "Try Again" repeats only the writes that failed: nothing has to be typed
 * twice, and nothing that did save is sent twice.
 */
export async function saveInBackground(failureTitle: string, writes: (() => Promise<unknown>)[]): Promise<void> {
  const results = await Promise.allSettled(writes.map((write) => write()))
  const failed = writes.filter((_, i) => results[i].status === 'rejected')
  if (failed.length === 0) return

  const { reason } = results.find((r): r is PromiseRejectedResult => r.status === 'rejected')!
  reportError('background-save', reason, { failed: failed.length, total: writes.length })
  haptics.error()
  Alert.alert(failureTitle, reason instanceof Error ? reason.message : undefined, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Try Again', onPress: () => void saveInBackground(failureTitle, failed) },
  ])
}

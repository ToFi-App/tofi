import Constants from 'expo-constants'
import * as Notifications from 'expo-notifications'
import { openStore } from '@/lib/storage/openStore'
import { createHeadlessApiClient } from '@/lib/api/client'
import { reportError } from '@/lib/observability/log'
import { readNotificationPermission } from '@/lib/notifications/permission'

/**
 * This install's push address. The backend can only push to a phone whose Expo push token it
 * holds, so once notifications are allowed the token is saved for whoever is signed in, and taken
 * back off the server on sign-out.
 *
 * Never asks for permission: the prompt belongs to flows the user started (a budget alert, the
 * Notifications setting). Without permission iOS wouldn't show a push anyway.
 *
 * What was last registered, and for whom, is kept locally so that coming back to the foreground
 * only reaches the backend when something changed.
 */
const store = openStore('ledge-push-token')
const TOKEN_KEY = 'token'
const USER_KEY = 'userId'

/** Sign-out waits at most this long for the server, so no signal can't keep someone signed in. */
export const UNREGISTER_TIMEOUT_MS = 3000

export type PushTokenSync = 'registered' | 'unchanged' | 'no-permission' | 'failed'

let client: ReturnType<typeof createHeadlessApiClient> | null = null
const api = () => (client ??= createHeadlessApiClient())

/** Registers this install's token for `userId` if it isn't already. Never throws. */
export async function syncPushToken(userId: string): Promise<PushTokenSync> {
  try {
    const { granted } = await readNotificationPermission()
    if (!granted) return 'no-permission'

    const projectId = Constants.expoConfig?.extra?.eas?.projectId
    if (!projectId) throw new Error('EAS project id is missing from the app config')
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId })

    if (store.getString(TOKEN_KEY) === token && store.getString(USER_KEY) === userId) return 'unchanged'
    await api().notifications.registerPushToken.mutate({ token })
    // Written only once the server has it, so a failed attempt is retried on the next foreground.
    store.set(TOKEN_KEY, token)
    store.set(USER_KEY, userId)
    return 'registered'
  } catch (err) {
    reportError('push-token-sync', err)
    return 'failed'
  }
}

/**
 * Takes this phone off the signed-in user's pushes. Call before the session ends — the request
 * needs it. Never throws, and gives up after UNREGISTER_TIMEOUT_MS: if the server isn't reached,
 * the row stays until the next account to sign in here takes the token over.
 */
export async function unregisterPushToken(): Promise<void> {
  const token = store.getString(TOKEN_KEY)
  forgetPushToken()
  if (!token) return
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    await Promise.race([
      api().notifications.unregisterPushToken.mutate({ token }),
      new Promise<void>((resolve) => {
        timer = setTimeout(resolve, UNREGISTER_TIMEOUT_MS)
      }),
    ])
  } catch (err) {
    reportError('push-token-unregister', err)
  } finally {
    clearTimeout(timer)
  }
}

/** Forgets what this install registered, without telling the server (whose rows are already gone). */
export function forgetPushToken(): void {
  store.delete(TOKEN_KEY)
  store.delete(USER_KEY)
}

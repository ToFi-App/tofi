import { useEffect } from 'react'
import { AppState } from 'react-native'
import { syncPushToken } from '@/lib/notifications/pushToken'

/**
 * Keeps the backend holding this phone's push token for the signed-in user.
 *
 * Checks on mount and every time the app comes back to the foreground. That also covers
 * permission granted later: the iOS prompt sends the app inactive and back to active, and so does
 * a trip to Settings, so either way the token is registered as soon as it's allowed.
 */
export function usePushTokenRegistration(userId: string): void {
  useEffect(() => {
    void syncPushToken(userId)
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void syncPushToken(userId)
    })
    return () => subscription.remove()
  }, [userId])
}

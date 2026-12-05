import { useEffect, useState } from 'react'
import { AppState } from 'react-native'
import { getLockAvailability, type LockLabel } from '@/lib/appLock/authenticate'
import { APP_LOCK_LABEL_KEY, preferences } from '@/lib/storage/preferences'

export interface LockAvailability {
  isLoading: boolean
  canLock: boolean
  label: LockLabel
}

/**
 * Whether this device can lock ToFi and what to call the lock. Re-read on every return to the
 * foreground, since Face ID and the passcode are changed in iOS Settings, outside the app.
 */
export function useLockAvailability(): LockAvailability {
  // The label is remembered from the last check, so a Touch ID or passcode-only phone doesn't
  // read "Face ID" for a beat while the check runs. Only the very first run has to guess.
  const [availability, setAvailability] = useState<LockAvailability>(() => ({
    isLoading: true,
    canLock: false,
    label: (preferences.getString(APP_LOCK_LABEL_KEY) as LockLabel | undefined) ?? 'Face ID',
  }))

  useEffect(() => {
    let active = true
    const refresh = () => {
      void getLockAvailability().then((next) => {
        preferences.set(APP_LOCK_LABEL_KEY, next.label)
        if (active) setAvailability({ isLoading: false, ...next })
      })
    }
    refresh()
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh()
    })
    return () => {
      active = false
      subscription.remove()
    }
  }, [])

  return availability
}

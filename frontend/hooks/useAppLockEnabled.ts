import { useMMKVBoolean } from 'react-native-mmkv'
import { APP_LOCK_ENABLED_KEY, preferences } from '@/lib/storage/preferences'

/**
 * The app-lock setting. A device preference, not a user one: it survives sign-out, and
 * useMMKVBoolean re-renders every reader, so the lock and the Settings switch never disagree.
 */
export function useAppLockEnabled(): [boolean, (next: boolean) => void] {
  const [enabled, setEnabled] = useMMKVBoolean(APP_LOCK_ENABLED_KEY, preferences)
  return [enabled ?? false, setEnabled]
}

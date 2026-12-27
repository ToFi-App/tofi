import * as SecureStore from 'expo-secure-store'
import { Platform } from 'react-native'

/**
 * Whether anyone has ever signed in on this phone. In the Keychain because iOS keeps that when the
 * app is deleted, so someone reinstalling isn't shown around an app they already use.
 */
const KEY = 'tofi-signed-in-before'
const OPTIONS = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY }

export async function hasSignedInBefore(): Promise<boolean> {
  if (Platform.OS === 'web') return false
  return (await SecureStore.getItemAsync(KEY, OPTIONS)) !== null
}

export async function rememberSignIn(): Promise<void> {
  if (Platform.OS === 'web') return
  // Losing this only means seeing the previews again.
  await SecureStore.setItemAsync(KEY, '1', OPTIONS).catch(() => {})
}

import * as LocalAuthentication from 'expo-local-authentication'
import { whileSystemPromptOpen } from '@/lib/appLock/systemPrompt'

// Guards against stacking a second Face ID sheet on one already up.
let promptOpen = false

/**
 * Asks for Face ID or Touch ID, falling back to the iPhone passcode. Resolves true only on
 * success; a cancel, a failure, or a second call while a sheet is already up resolves false.
 */
export async function authenticate(promptMessage: string): Promise<boolean> {
  if (promptOpen) return false
  promptOpen = true
  try {
    const result = await whileSystemPromptOpen(() =>
      LocalAuthentication.authenticateAsync({ promptMessage, disableDeviceFallback: false }),
    )
    // With no passcode left on the device there is nothing to check against, and removing the
    // passcode already took the passcode — so this lets the owner in rather than locking them out.
    return result.success || result.error === 'passcode_not_set'
  } catch {
    return false
  } finally {
    promptOpen = false
  }
}

export type LockLabel = 'Face ID' | 'Touch ID' | 'Passcode'

/**
 * Whether this device can lock ToFi at all (it needs at least a passcode), and what to call the
 * lock — the name of the biometry the device has, or "Passcode" when it has none enrolled.
 */
export async function getLockAvailability(): Promise<{ canLock: boolean; label: LockLabel }> {
  const [level, types] = await Promise.all([
    LocalAuthentication.getEnrolledLevelAsync(),
    LocalAuthentication.supportedAuthenticationTypesAsync(),
  ])
  const hasBiometrics = level >= LocalAuthentication.SecurityLevel.BIOMETRIC_WEAK
  const label: LockLabel = !hasBiometrics
    ? 'Passcode'
    : types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)
      ? 'Face ID'
      : types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)
        ? 'Touch ID'
        : 'Passcode'
  return { canLock: level !== LocalAuthentication.SecurityLevel.NONE, label }
}

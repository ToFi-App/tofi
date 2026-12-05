import * as ScreenCapture from 'expo-screen-capture'
import { setSystemPromptHook } from '@/lib/appLock/systemPrompt'

// Full strength: a lighter blur can leave large figures legible in the app switcher.
const BLUR_INTENSITY = 1

let wanted = false
let suspended = false
let applied = false

async function sync(): Promise<void> {
  const next = wanted && !suspended
  if (next === applied) return
  applied = next
  try {
    await (next ? ScreenCapture.enableAppSwitcherProtectionAsync(BLUR_INTENSITY) : ScreenCapture.disableAppSwitcherProtectionAsync())
  } catch {
    // The JS cover still hides the app on inactive; a failed native call only loses the backstop.
    applied = !next
  }
}

/**
 * Turns the native app-switcher blur on or off. Native because iOS snapshots the app as soon as it
 * leaves, before a JS cover is guaranteed to have rendered.
 */
export function setAppSwitcherProtection(enabled: boolean): Promise<void> {
  wanted = enabled
  return sync()
}

// The library blurs on every resign-active, which includes ToFi's own Face ID and permission
// sheets — so it stands down for those, or the Settings switch would blur Settings behind Face ID.
setSystemPromptHook({
  before: () => {
    suspended = true
    return sync()
  },
  after: () => {
    suspended = false
    return sync()
  },
})

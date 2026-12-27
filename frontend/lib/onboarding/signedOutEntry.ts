import { SUBSCRIPTION_MODEL_FLAG } from '@/lib/featureFlags/flags'

/** Longest a first launch waits to hear whether the previews are on. */
const FLAGS_TIMEOUT_MS = 2000

interface FlagClient {
  reloadFeatureFlagsAsync(): Promise<unknown>
  isFeatureEnabled(key: string): boolean | undefined
}

/**
 * Where someone signed out starts: the previews of what ToFi does, or sign-in if they have signed in
 * on this phone before. Sign-in whenever anything goes wrong, so nobody is kept out by it.
 */
export async function signedOutEntry(deps: {
  hasSignedInBefore: () => Promise<boolean>
  client: FlagClient | null
}): Promise<'/(auth)/welcome' | '/(auth)/login'> {
  try {
    if (!deps.client || (await deps.hasSignedInBefore())) return '/(auth)/login'
    // On a first launch nothing is cached, so the flag would read as off until this lands.
    let timer: ReturnType<typeof setTimeout> | undefined
    await Promise.race([
      deps.client.reloadFeatureFlagsAsync(),
      new Promise((resolve) => (timer = setTimeout(resolve, FLAGS_TIMEOUT_MS))),
    ]).finally(() => clearTimeout(timer))
    return deps.client.isFeatureEnabled(SUBSCRIPTION_MODEL_FLAG) === true ? '/(auth)/welcome' : '/(auth)/login'
  } catch {
    return '/(auth)/login'
  }
}

import PostHog from 'posthog-react-native'
import { demo } from '@/lib/demo'
import { openStore } from '@/lib/storage/openStore'

/**
 * The app's one PostHog client, used for feature flags and nothing else (docs/feature-flags.md).
 *
 * Null when EXPO_PUBLIC_POSTHOG_KEY isn't set, as in a local build without it, and in demo mode: every flag then
 * reads as off and nothing is sent anywhere.
 *
 * Everything PostHog would capture on its own is off: no app lifecycle events, no session replay,
 * no screen or touch autocapture (those only run through PostHogProvider, which the app doesn't
 * mount), no "$feature_flag_called" event per flag read, and no GeoIP lookup. What does reach
 * PostHog is the identify on sign-in (user id and email, so flags can target by email) and the
 * flag fetches themselves.
 */
const projectKey = demo ? undefined : process.env.EXPO_PUBLIC_POSTHOG_KEY?.trim()

// Its own MMKV instance, like the app's other stores, so PostHog's cached flags and anonymous id
// never mix with the transaction cache or preferences. Synchronous, so cached flags are readable
// on the first render after launch rather than after an async storage read.
const storage = openStore('ledge-feature-flags')

export const featureFlagClient: PostHog | null = projectKey
  ? new PostHog(projectKey, {
      // The project's region: https://us.i.posthog.com or https://eu.i.posthog.com.
      host: process.env.EXPO_PUBLIC_POSTHOG_HOST?.trim() || 'https://us.i.posthog.com',
      customStorage: {
        getItem: (key) => storage.getString(key) ?? null,
        setItem: (key, value) => storage.set(key, value),
      },
      captureAppLifecycleEvents: false,
      enableSessionReplay: false,
      sendFeatureFlagEvent: false,
      disableGeoip: true,
      personProfiles: 'identified_only',
    })
  : null

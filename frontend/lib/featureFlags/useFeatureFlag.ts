import { useEffect, useState } from 'react'
import { featureFlagClient } from './client'

/**
 * Whether a feature flag is on for the signed-in user. Off until PostHog says otherwise: with no
 * project key, before the first fetch on a fresh install, or for a flag that doesn't exist.
 *
 * Reads the cached value first, so a flag that was on last launch is on from the first frame, then
 * follows PostHog's updates (a fetch after sign-in, or a change made in the dashboard picked up on
 * the next reload).
 *
 * Flag keys are the ones created in PostHog; list them in docs/feature-flags.md.
 */
export function useFeatureFlag(key: string): boolean {
  const [enabled, setEnabled] = useState(() => featureFlagClient?.isFeatureEnabled(key) === true)

  useEffect(() => {
    const client = featureFlagClient
    if (!client) return
    const read = () => setEnabled(client.isFeatureEnabled(key) === true)
    read()
    return client.onFeatureFlags(read)
  }, [key])

  return enabled
}

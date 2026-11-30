import { useEffect, useRef } from 'react'
import { featureFlagClient } from '@/lib/featureFlags/client'
import { syncFlagIdentity } from '@/lib/featureFlags/identity'
import { supabaseAuth } from '@/lib/supabase/auth'

/**
 * Keeps PostHog's idea of who is signed in matched to Supabase's, so email-targeted feature flags
 * resolve for the right person. Listens at the auth layer, like useResetCacheOnUserChange, so every
 * way a session starts or ends is covered — including the session restored at launch, which
 * Supabase reports as its first event.
 */
export function useFeatureFlagIdentity(): void {
  const identifiedUserId = useRef<string | null | undefined>(undefined)

  useEffect(() => {
    const client = featureFlagClient
    if (!client) return
    const { data: listener } = supabaseAuth.auth.onAuthStateChange((_event, session) => {
      identifiedUserId.current = syncFlagIdentity(client, identifiedUserId.current, session)
    })
    return () => listener.subscription.unsubscribe()
  }, [])
}

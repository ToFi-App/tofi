import { useEffect, useState } from 'react'
import { Redirect } from 'expo-router'
import { useSession } from '@/lib/supabase/auth'
import { hasSignedInBefore } from '@/lib/auth/signedInBefore'
import { featureFlagClient } from '@/lib/featureFlags/client'
import { signedOutEntry } from '@/lib/onboarding/signedOutEntry'
import { LoadingScreen } from '@/components/ui/LoadingScreen'

/** Its own component so nothing is asked for when someone is already signed in. */
function SignedOutEntry() {
  const [href, setHref] = useState<Awaited<ReturnType<typeof signedOutEntry>> | null>(null)
  useEffect(() => {
    void signedOutEntry({ hasSignedInBefore, client: featureFlagClient }).then(setHref)
  }, [])

  return href ? <Redirect href={href} /> : <LoadingScreen />
}

export default function Index() {
  const { session, isLoading } = useSession()

  if (isLoading) return <LoadingScreen />

  return session ? <Redirect href="/onboarding" /> : <SignedOutEntry />
}

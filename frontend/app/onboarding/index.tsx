import { Redirect } from 'expo-router'
import { useOnboardingGate } from '@/hooks/useOnboardingGate'
import { EmptyState } from '@/components/ui/EmptyState'
import { LoadingScreen } from '@/components/ui/LoadingScreen'

const STEP_ROUTES = {
  'needs-credentials': '/onboarding/plaid-setup',
  'needs-plan': '/onboarding/trial',
  'needs-link': '/onboarding/link-account',
  'needs-seeding': '/onboarding/seeding',
  ready: '/(tabs)',
} as const

export default function OnboardingIndex() {
  const { status, retry } = useOnboardingGate()

  if (status === 'loading') return <LoadingScreen />

  if (status === 'unreachable') {
    return <EmptyState message="Couldn't load your accounts. Check your connection and try again." actionLabel="Try Again" onAction={retry} />
  }

  return <Redirect href={STEP_ROUTES[status]} />
}

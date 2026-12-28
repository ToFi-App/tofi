import { router } from 'expo-router'
import { Pressable, Text } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Paywall } from '@/components/subscription/Paywall'
import { EmptyState } from '@/components/ui/EmptyState'
import { LoadingScreen } from '@/components/ui/LoadingScreen'
import { useSubscription } from '@/hooks/useSubscription'

/**
 * Connecting banks needs a plan, and ToFi works without one, so this can be turned down. No Sign Out here,
 * unlike the other steps: closing it leads on into the app, which has it in Settings.
 */
export default function TrialScreen() {
  const insets = useSafeAreaInsets()
  const { overview, canAddOwnKeys, isLoading, retry } = useSubscription()
  if (isLoading) return <LoadingScreen />
  // Never sell a plan on a guess: someone with their own keys, or already paying, looks the same here.
  if (!overview) return <EmptyState message="Couldn’t load your plan." actionLabel="Try Again" onAction={retry} />

  return (
    <Paywall
      insets={insets}
      onActive={() => router.replace('/onboarding/link-account')}
      onClose={() => router.replace('/onboarding/seeding')}
    >
      {canAddOwnKeys ? (
        <Pressable onPress={() => router.replace('/onboarding/plaid-setup')} accessibilityRole="button" hitSlop={8}>
          <Text className="text-center font-sansMed text-sm text-primary">Use my own Plaid keys</Text>
        </Pressable>
      ) : null}
    </Paywall>
  )
}

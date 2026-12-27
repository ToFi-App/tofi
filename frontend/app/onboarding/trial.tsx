import { router } from 'expo-router'
import { Pressable, ScrollView, Text, View } from 'react-native'
import { OnboardingStepHeader } from '@/components/onboarding/OnboardingStepHeader'
import { PlanOffer } from '@/components/subscription/PlanOffer'
import { EmptyState } from '@/components/ui/EmptyState'
import { LoadingScreen } from '@/components/ui/LoadingScreen'
import { Button } from '@/components/ui/Button'
import { useSubscription } from '@/hooks/useSubscription'

/** Connecting banks needs a plan, and ToFi works without one, so this can be turned down. */
export default function TrialScreen() {
  const { overview, canAddOwnKeys, isLoading, retry } = useSubscription()
  if (isLoading) return <LoadingScreen />
  // Never sell a plan on a guess: someone with their own keys, or already paying, looks the same here.
  if (!overview) return <EmptyState message="Couldn’t load your plan." actionLabel="Try Again" onAction={retry} />

  return (
    <View className="flex-1 bg-background">
      <OnboardingStepHeader step={1} />
      <ScrollView contentContainerClassName="gap-6 px-5 py-8">
        <PlanOffer onActive={() => router.replace('/onboarding/link-account')} />
        <View className="gap-3">
          <Button label="Not Now" variant="secondary" onPress={() => router.replace('/onboarding/seeding')} />
          <Text className="text-center font-sans text-sm leading-5 text-textPrimary">
            You can still add transactions by hand, split costs and use Apple Card. Start a plan any time in Settings.
          </Text>
        </View>
        {canAddOwnKeys ? (
          <Pressable onPress={() => router.replace('/onboarding/plaid-setup')} accessibilityRole="button" hitSlop={8}>
            <Text className="text-center font-sansMed text-sm text-primary">Use my own Plaid keys</Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </View>
  )
}

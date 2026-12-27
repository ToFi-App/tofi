import { router } from 'expo-router'
import { ScrollView, Text, View } from 'react-native'
import { onboardingBackTarget } from '@/lib/onboarding/backTarget'
import { api } from '@/lib/api/client'
import { useLinkSession } from '@/hooks/useLinkSession'
import { useSubscription } from '@/hooks/useSubscription'
import { OnboardingStepHeader } from '@/components/onboarding/OnboardingStepHeader'
import { PlanConnectRows } from '@/components/subscription/PlanConnectRows'
import { Button } from '@/components/ui/Button'
import { ErrorBanner } from '@/components/ui/ErrorBanner'

export default function LinkAccountScreen() {
  const { access, overview } = useSubscription()
  const isPlanPath = access !== 'own-keys'
  const backTarget = onboardingBackTarget(2, { isPlanPath })
  // Create mode is correct here and only here: onboarding is by definition a first connection,
  // so there is no existing Item to update.
  const { openCreateLink, isConnecting, error, setError } = useLinkSession()
  // On a plan several can be connected before moving on, so the screen has to know once one is.
  const institutions = api.accounts.listInstitutions.useQuery(undefined, { enabled: isPlanPath })
  const connected = (institutions.data ?? []).map((institution) => institution.institutionName)
  const finish = () => router.replace('/onboarding/seeding')

  return (
    <View className="flex-1 bg-background">
      <OnboardingStepHeader
        step={2}
        access={access}
        onBack={backTarget ? () => router.replace(backTarget) : undefined}
      />
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} contentContainerClassName="justify-center gap-6 px-5 py-8">
        <View className="gap-2">
          <Text className="font-sansSemi text-xl text-textPrimary">Link your first account</Text>
          <Text className="font-sans text-base leading-6 text-textSecondary">
            Connect a checking, savings, credit card, or investment account through Plaid. Your
            credentials go straight to your bank — ToFi never sees them.
          </Text>
        </View>

        {error ? <ErrorBanner message={error} onDismiss={() => setError(null)} /> : null}

        {isPlanPath && overview ? (
          <>
            <PlanConnectRows overview={overview} onConnect={(kind) => void openCreateLink({ kind })} disabled={isConnecting} />
            {connected.length > 0 ? (
              <Text className="font-sans text-base leading-6 text-textPrimary">Connected: {connected.join(', ')}</Text>
            ) : null}
            <Button
              label={connected.length > 0 ? 'Continue' : 'Not Now'}
              variant={connected.length > 0 ? 'primary' : 'secondary'}
              onPress={finish}
              disabled={isConnecting}
            />
          </>
        ) : (
          <Button label="Connect a bank account" onPress={() => void openCreateLink({ onCompleted: finish })} loading={isConnecting} />
        )}
      </ScrollView>
    </View>
  )
}

import { router, Stack } from 'expo-router'
import { useState } from 'react'
import { Alert, Linking, ScrollView } from 'react-native'
import { signOut } from '@/lib/supabase/auth'
import { outboxes } from '@/lib/outbox/outbox'
import { SettingsRow } from '@/components/ui/SettingsRow'
import { SettingsGroup } from '@/components/settings/SettingsBlocks'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { DeleteAccountDialog } from '@/components/settings/DeleteAccountDialog'
import { LOGO_DEV_URL, PRIVACY_POLICY_URL, SUPPORT_URL, TERMS_URL } from '@/constants/links'
import { SettingsPlan } from '@/components/subscription/SettingsPlan'
import { TabBarSpacer } from '@/components/navigation/FloatingTabs'
import { useLockAvailability } from '@/hooks/useLockAvailability'
import { useSubscription } from '@/hooks/useSubscription'
import { SettingsWidgetsPage } from '@/components/settings/SettingsWidgetsPage'
import { useNewTabs } from '@/lib/featureFlags/newTabs'

export default function SettingsIndexScreen() {
  const isNew = useNewTabs()
  const [error, setError] = useState<string | null>(null)
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const lock = useLockAvailability()
  const { isFlagOn, access, overview, canAddOwnKeys } = useSubscription()

  function handleSignOut() {
    if (!outboxes.hasUnsaved()) {
      void endSession()
      return
    }
    Alert.alert(
      'Sign out and lose unsaved changes?',
      "Some of your changes haven't synced yet. Signing out deletes them.",
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign Out', style: 'destructive', onPress: () => void endSession() },
      ],
    )
  }

  async function endSession() {
    try {
      await signOut()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign out. Try again.')
    }
  }

  if (isNew) {
    return (
      <>
        {/* The page has its own large title. */}
        <Stack.Screen options={{ headerShown: false }} />
        <SettingsWidgetsPage
          banner={error ? <ErrorBanner message={error} onDismiss={() => setError(null)} /> : null}
          onSignOut={handleSignOut}
          onDeleteAccount={() => setIsDeleteOpen(true)}
        />
        <DeleteAccountDialog visible={isDeleteOpen} onClose={() => setIsDeleteOpen(false)} />
      </>
    )
  }

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" className="flex-1" contentContainerClassName="gap-6 px-5 pb-6">
      {error ? <ErrorBanner message={error} onDismiss={() => setError(null)} /> : null}

      <SettingsPlan />

      <SettingsGroup title="Accounts">
        <SettingsRow icon="link" label="Linked Institutions" onPress={() => router.push('/(tabs)/settings/institutions')} />
        {access === 'own-keys' || canAddOwnKeys ? (
          <SettingsRow icon="key" label="Plaid Developer Account" onPress={() => router.push('/(tabs)/settings/plaid-account')} />
        ) : null}
        <SettingsRow icon="pricetags" label="Categories" onPress={() => router.push('/(tabs)/settings/categories')} />
      </SettingsGroup>

      <SettingsGroup title="Preferences">
        <SettingsRow icon="notifications" label="Notifications" onPress={() => router.push('/(tabs)/settings/notifications')} />
        <SettingsRow icon="lock-closed" label={lock.label} onPress={() => router.push('/(tabs)/settings/app-lock')} />
        <SettingsRow icon="card" label="Apple Accounts" onPress={() => router.push('/(tabs)/settings/apple-accounts')} />
        <SettingsRow icon="calendar" label="Calendar" onPress={() => router.push('/(tabs)/settings/calendar-display')} />
      </SettingsGroup>

      <SettingsGroup title="Legal">
        <SettingsRow icon="shield-checkmark" label="Privacy Policy" onPress={() => Linking.openURL(PRIVACY_POLICY_URL)} />
        <SettingsRow icon="document-text" label="Terms of Service" onPress={() => Linking.openURL(TERMS_URL)} />
        <SettingsRow icon="help-circle" label="Support" onPress={() => Linking.openURL(SUPPORT_URL)} />
        <SettingsRow icon="image" label="Stock logos provided by Logo.dev" onPress={() => Linking.openURL(LOGO_DEV_URL)} />
      </SettingsGroup>

      {/* Someone who has never had a plan finds the tour on the plan's card instead. */}
      {isFlagOn && (access === 'own-keys' || overview?.plan) ? (
        <SettingsGroup title="About">
          <SettingsRow icon="sparkles" label="Take the Tour" onPress={() => router.push('/tour')} />
        </SettingsGroup>
      ) : null}

      <SettingsGroup title="Session">
        <SettingsRow icon="log-out" label="Sign Out" tone="danger" onPress={handleSignOut} />
        <SettingsRow icon="trash" label="Delete Account" tone="danger" onPress={() => setIsDeleteOpen(true)} />
      </SettingsGroup>

      <DeleteAccountDialog visible={isDeleteOpen} onClose={() => setIsDeleteOpen(false)} />
      <TabBarSpacer />
    </ScrollView>
  )
}

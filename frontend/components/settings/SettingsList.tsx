import { useState } from 'react'
import { Linking } from 'react-native'
import { signOut } from '@/lib/supabase/auth'
import { LOGO_DEV_URL, PRIVACY_POLICY_URL, SUPPORT_URL, TERMS_URL } from '@/constants/links'
import { useLockAvailability } from '@/hooks/useLockAvailability'
import { PageTitle } from '@/components/layout/Hero'
import { DetailBody } from '@/components/layout/MasterDetail'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { SettingsRow } from '@/components/ui/SettingsRow'
import { DeleteAccountSheet } from './DeleteAccountSheet'
import { SettingsGroup } from './SettingsBlocks'

/** Settings' list pane: its pages, the legal links, and the way out. */
export function SettingsList({ selectedId, onSelect }: { selectedId: string | null; onSelect: (page: string) => void }) {
  const [error, setError] = useState<string | null>(null)
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const lock = useLockAvailability()
  const page = (id: string) => ({ selected: id === selectedId, onPress: () => onSelect(id) })

  async function handleSignOut() {
    try {
      await signOut()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign out. Try again.')
    }
  }

  return (
    <DetailBody gap={24}>
      <PageTitle title="Settings" />
      {error ? <ErrorBanner message={error} onDismiss={() => setError(null)} /> : null}

      <SettingsGroup title="Accounts">
        <SettingsRow icon="link" label="Linked Institutions" {...page('institutions')} />
        <SettingsRow icon="key" label="Plaid Developer Account" {...page('plaid-account')} />
        <SettingsRow icon="pricetags" label="Categories" {...page('categories')} />
      </SettingsGroup>

      <SettingsGroup title="Preferences">
        <SettingsRow icon="notifications" label="Notifications" {...page('notifications')} />
        <SettingsRow icon="lock-closed" label={lock.label} {...page('app-lock')} />
        <SettingsRow icon="card" label="Apple Accounts" {...page('apple-accounts')} />
        <SettingsRow icon="calendar" label="Calendar" {...page('calendar-display')} />
      </SettingsGroup>

      <SettingsGroup title="Legal">
        <SettingsRow icon="shield-checkmark" label="Privacy Policy" onPress={() => Linking.openURL(PRIVACY_POLICY_URL)} />
        <SettingsRow icon="document-text" label="Terms of Service" onPress={() => Linking.openURL(TERMS_URL)} />
        <SettingsRow icon="help-circle" label="Support" onPress={() => Linking.openURL(SUPPORT_URL)} />
        <SettingsRow icon="image" label="Stock logos provided by Logo.dev" onPress={() => Linking.openURL(LOGO_DEV_URL)} />
      </SettingsGroup>

      <SettingsGroup title="Session">
        <SettingsRow icon="log-out" label="Sign Out" tone="danger" onPress={handleSignOut} />
        <SettingsRow icon="trash" label="Delete Account" tone="danger" onPress={() => setIsDeleteOpen(true)} />
      </SettingsGroup>

      <DeleteAccountSheet visible={isDeleteOpen} onClose={() => setIsDeleteOpen(false)} />
    </DetailBody>
  )
}

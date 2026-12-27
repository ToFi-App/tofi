import { SettingsPage } from '@/components/settings/SettingsPage'
import { PlaidCredentialsForm } from '@/components/plaid/PlaidCredentialsForm'

export function PlaidAccountPage() {
  return (
    <SettingsPage title="Plaid Developer Account">
      <PlaidCredentialsForm />
    </SettingsPage>
  )
}

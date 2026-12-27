import { Linking } from 'react-native'
import { useAccounts } from '@/hooks/useAccounts'
import type { useAddAccountFlow } from '@/hooks/useAddAccountFlow'
import { AddAccountSheet } from '@/components/accounts/AddAccountSheet'

/**
 * The add-account picker wired to useAddAccountFlow, so every screen with an "Add account" button
 * opens the same sheet: Net Worth's header and Settings → Linked Institutions alike.
 */
export function AddAccountFlowSheet({ flow }: { flow: ReturnType<typeof useAddAccountFlow> }) {
  const accounts = useAccounts()

  return (
    <AddAccountSheet
      visible={flow.pickerOpen}
      onClose={flow.closePicker}
      institutions={flow.connectedInstitutions}
      logoByItemId={flow.logoByItemId}
      onManageInstitution={flow.manageInstitution}
      appleAccounts={{
        // Hidden entirely when the device cannot serve FinanceKit data, and once the accounts are
        // already connected there is nothing left for this row to do.
        visible: accounts.financeKitStatus !== null && accounts.financeKitStatus !== 'unavailable',
        isConnected: accounts.financeKitStatus === 'authorized',
        onConnect: async () => {
          flow.closePicker()
          const outcome = await accounts.syncFinanceKit({ requestIfNeeded: true })
          // Denied is terminal for this session: iOS will not re-prompt, so the only remedy is
          // Settings. Net Worth's item-error row carries that affordance once status is denied.
          if (outcome.status === 'denied') void Linking.openSettings()
        },
      }}
      onConnectNewBank={flow.connectNewBank}
      plan={flow.planOverview ? { overview: flow.planOverview, onConnect: flow.connectKind } : undefined}
    />
  )
}

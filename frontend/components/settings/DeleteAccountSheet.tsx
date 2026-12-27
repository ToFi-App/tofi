import { useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { BottomSheet, useSheetScroll } from '@/components/ui/BottomSheet'
import { Button } from '@/components/ui/Button'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { useDeleteAccount } from '@/hooks/useDeleteAccount'
import { useManageApplePlan } from '@/hooks/useManageApplePlan'
import { useSubscription } from '@/hooks/useSubscription'
import { keepsCharging } from '@/lib/subscription/access'
import { SheetHeader } from '@/components/ui/SheetHeader'

interface DeleteAccountSheetProps {
  visible: boolean
  onClose: () => void
}

/**
 * Two-step confirmation for account deletion.
 *
 * The consequences are spelled out before the destructive button is reachable, because this is
 * the one action in the app with nothing to undo it — there is no trash, no grace period, and
 * the Plaid Items are revoked as part of it.
 *
 * Only Apple can stop a subscription, so one that would renew is offered Apple's cancel sheet first.
 * Deleting without cancelling stays possible: App Review requires it, and the choice is theirs.
 */
export function DeleteAccountSheet({ visible, onClose }: DeleteAccountSheetProps) {
  const sheetScroll = useSheetScroll()
  const { deleteAccount, isDeleting } = useDeleteAccount()
  const { access, overview } = useSubscription()
  const { manage, isOpening } = useManageApplePlan()
  const [error, setError] = useState<string | null>(null)
  const willKeepCharging = keepsCharging(overview?.plan)
  const hasOwnKeys = access === 'own-keys'

  async function handleDelete() {
    setError(null)
    try {
      await deleteAccount()
      // No navigation and no onClose: the session is gone, so the auth gate unmounts this
      // whole tree. Closing the sheet first would flash the settings screen on the way out.
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete your account. Try again.')
    }
  }

  function handleClose() {
    if (isDeleting) return
    setError(null)
    onClose()
  }

  return (
    <BottomSheet visible={visible} onClose={handleClose} contentScroll={sheetScroll}>
      <SheetHeader title="Delete Account" onClose={handleClose} closeDisabled={isDeleting} />

      <ScrollView
        {...sheetScroll.scrollProps}
        className="px-5"
        contentContainerClassName="gap-6 pb-10"
      >
        {error ? <ErrorBanner message={error} onDismiss={() => setError(null)} /> : null}

        <Text className="font-sans text-base leading-6 text-textPrimary">
          This permanently deletes your ToFi account. It cannot be undone.
        </Text>

        <View className="gap-3 rounded-xl bg-surfaceRaised p-4">
          <Text className="font-sansSemi text-sm text-textPrimary">What gets deleted</Text>
          <Text className="font-sans text-sm leading-5 text-textPrimary">
            • Every linked institution, and ToFi's access to it{'\n'}• All accounts, transactions,
            and investment holdings{'\n'}• Your categories, budgets, notes, and reimbursements
            {hasOwnKeys ? '\n• Your saved Plaid developer credentials' : ''}
            {'\n'}• Your sign-in
          </Text>
        </View>

        <Text className="font-sans text-sm leading-5 text-textPrimary">
          {hasOwnKeys ? "Your own Plaid developer account stays yours — only ToFi's connection to it is removed. " : ''}
          Your bank accounts themselves are untouched.
        </Text>

        {willKeepCharging ? (
          <View className="gap-3">
            <Text className="font-sansSemi text-base leading-6 text-textPrimary">
              Cancel your subscription first. Apple keeps charging you after your account is deleted, and only you can stop it.
            </Text>
            <Button label="Cancel Subscription" onPress={() => void manage()} loading={isOpening} disabled={isDeleting} />
          </View>
        ) : null}

        <Button
          label={willKeepCharging ? 'Delete Without Cancelling' : 'Delete My Account'}
          variant="danger"
          onPress={handleDelete}
          loading={isDeleting}
          disabled={isOpening}
        />
        <Button label={willKeepCharging ? 'Keep My Account' : 'Cancel'} variant="secondary" onPress={handleClose} disabled={isDeleting} />
      </ScrollView>
    </BottomSheet>
  )
}

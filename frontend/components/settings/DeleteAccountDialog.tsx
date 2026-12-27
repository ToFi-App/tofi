import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { AppModal } from '@/components/ui/AppModal'
import { Button } from '@/components/ui/Button'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { borderRadius, colors, shadow } from '@/constants/theme'
import { useDeleteAccount } from '@/hooks/useDeleteAccount'
import { useManageApplePlan } from '@/hooks/useManageApplePlan'
import { useSubscription } from '@/hooks/useSubscription'
import { keepsCharging } from '@/lib/subscription/access'

interface DeleteAccountDialogProps {
  visible: boolean
  onClose: () => void
}

/**
 * The last step before deleting the account: what goes, in a sentence, and the button that does it.
 * Nothing undoes this, so it is never one tap from Settings.
 *
 * Only Apple can stop a subscription, so one that would renew is said here, with a link to Apple's own
 * sheet. Deleting without cancelling stays possible: App Review requires it, and the choice is theirs.
 */
export function DeleteAccountDialog({ visible, onClose }: DeleteAccountDialogProps) {
  const { deleteAccount, isDeleting } = useDeleteAccount()
  const { access, overview } = useSubscription()
  const { manage, isOpening } = useManageApplePlan()
  const [error, setError] = useState<string | null>(null)
  const plan = overview?.plan
  const hasOwnKeys = access === 'own-keys'

  async function handleDelete() {
    setError(null)
    try {
      await deleteAccount()
      // No navigation and no onClose: the session is gone, so the auth gate unmounts this
      // whole tree. Closing the dialog first would flash the settings screen on the way out.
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
    <AppModal visible={visible} transparent animationType="fade" onRequestClose={handleClose}>
      <View className="flex-1 items-center justify-center px-6" accessibilityViewIsModal>
        <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]} onPress={handleClose} accessible={false} />
        <View
          className="w-full gap-4 p-5"
          style={[shadow.md, { maxWidth: 400, borderRadius: borderRadius.xl, backgroundColor: colors.surface }]}
        >
          <View className="flex-row items-center justify-between">
            <Text className="font-sansSemi text-md text-textPrimary" accessibilityRole="header">
              Delete your account?
            </Text>
            <Pressable
              onPress={handleClose}
              disabled={isDeleting}
              accessibilityRole="button"
              accessibilityLabel="Close"
              className="-m-3 h-11 w-11 items-center justify-center active:opacity-60"
            >
              <Ionicons name="close" size={22} color={colors.textPrimary} />
            </Pressable>
          </View>

          {error ? <ErrorBanner message={error} onDismiss={() => setError(null)} /> : null}

          <Text className="font-sans text-base leading-6 text-textPrimary">
            Your linked accounts, transactions, budgets{hasOwnKeys ? ', Plaid keys' : ''} and sign-in are deleted for good.
            {keepsCharging(plan) ? ' Apple keeps charging for your plan until you cancel it.' : ''}
          </Text>

          {plan?.active ? (
            <Pressable
              onPress={() => void manage()}
              disabled={isOpening || isDeleting}
              accessibilityRole="link"
              className="-my-2 min-h-[44px] flex-row items-center gap-1 self-start active:opacity-60"
            >
              <Text className="font-sansSemi text-base text-primary">Manage Subscription</Text>
              <Ionicons name="chevron-forward" size={16} color={colors.primary} />
            </Pressable>
          ) : null}

          <Button label="Delete Account" variant="danger" onPress={handleDelete} loading={isDeleting} disabled={isOpening} />
        </View>
      </View>
    </AppModal>
  )
}

import { useMemo, useState } from 'react'
import { router, Stack } from 'expo-router'
import { Alert, Pressable, ScrollView, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { borderRadius, colors, shadow } from '@/constants/theme'
import { api } from '@/lib/api/client'
import { useAccounts } from '@/hooks/useAccounts'
import { useAddAccountFlow } from '@/hooks/useAddAccountFlow'
import { useSubscription } from '@/hooks/useSubscription'
import { unlinkWarning } from '@/lib/subscription/access'
import { formatAmount } from '@/lib/format/money'
import { writeOptimistically } from '@/lib/api/optimistic'
import { RARELY_CHANGES_MS } from '@/lib/api/staleTime'
import { clearItemCache } from '@/lib/storage/mmkv'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { LazyImage, LazyImageScope, useLazyScope } from '@/components/ui/LazyImage'
import { LoadingScreen } from '@/components/ui/LoadingScreen'
import { EmptyPreview } from '@/components/emptyStates/EmptyPreview'
import { InstitutionsOutline } from '@/components/emptyStates/outlines'
import { StatusPill } from '@/components/settings/SettingsBlocks'
import { PlanEndedCard } from '@/components/subscription/PlanEndedCard'
import { AddAccountFlowSheet } from '@/components/accounts/AddAccountFlowSheet'
import type { Account, Institution } from '@/types/domain'
import { TabBarSpacer } from '@/components/navigation/FloatingTabs'
import { haptics } from '@/lib/ui/haptics'

// One card per institution — guaranteed by clean-slate linking: relinking an institution
// replaces its previous connection, so duplicates can't accumulate here.
//
// Every action here except "Delete permanently" reuses the connection that already exists.
// That is deliberate: a Plaid plan caps how many Items an account may create for all time and
// /item/remove never gives one back, so revoking is a one-way door that costs an allowance to
// walk back through. Disconnecting instead leaves the Item intact and reversible for free.
export default function InstitutionsScreen() {
  const [error, setError] = useState<string | null>(null)
  const lazyImages = useLazyScope()
  const utils = api.useUtils()
  const { data: institutions, isLoading } = api.accounts.listInstitutions.useQuery(undefined, { staleTime: RARELY_CHANGES_MS })
  const accounts = useAccounts()
  // The same picker as Net Worth's "+": a bank already listed opens update mode, which is free,
  // and only "a new bank" spends a Plaid connection.
  const addAccount = useAddAccountFlow()
  const { access, overview } = useSubscription()
  const { isConnecting, error: linkError, setError: setLinkError } = addAccount

  const refresh = () => {
    utils.accounts.listInstitutions.invalidate()
    utils.accounts.list.invalidate()
  }

  const onError = (message: string) => (err: { message?: string }) => setError(err.message ?? message)

  const disconnectMutation = api.accounts.disconnectInstitution.useMutation({
    onSuccess: (_data, variables) => {
      // Cached transactions and cursor go together — see clearItemCache. Without this,
      // reconnecting would resume past the discarded history and never re-deliver it.
      clearItemCache(variables.itemId)
      refresh()
    },
    onError: onError('Could not disconnect this institution. Try again.'),
  })

  const reconnectMutation = api.accounts.reconnectInstitution.useMutation({
    onSuccess: refresh,
    onError: onError('Could not reconnect this institution. Try again.'),
  })

  // The card turns over at once; a disconnected bank's accounts are hidden with it.
  function setDisabled(itemId: string, disabled: boolean) {
    const mutation = disabled ? disconnectMutation : reconnectMutation
    writeOptimistically('institutions', utils.accounts.listInstitutions, {
      apply: (list) => list.map((item) => (item.itemId === itemId ? { ...item, disabled } : item)),
      request: () => mutation.mutateAsync({ itemId }),
    }).catch(() => {
      // Already shown by the mutation's own onError.
    })
  }

  const removeMutation = api.accounts.removeInstitution.useMutation({
    onSuccess: refresh,
    onError: onError('Could not remove this institution. Try again.'),
  })

  const accountsByItem = useMemo(() => {
    const map = new Map<string, Account[]>()
    for (const account of accounts.data ?? []) {
      const group = map.get(account.itemId) ?? []
      group.push(account)
      map.set(account.itemId, group)
    }
    return map
  }, [accounts.data])

  const busy = disconnectMutation.isLoading || reconnectMutation.isLoading || removeMutation.isLoading || isConnecting

  function confirmDelete(itemId: string, name: string) {
    haptics.warn()
    Alert.alert(
      'Delete Permanently?',
      `This revokes access to ${name} at Plaid and cannot be undone. Reconnecting it later will use up another Plaid connection.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => removeMutation.mutate({ itemId }) },
      ],
    )
  }

  /** On ToFi's key there is no turning it off for later: unlinking ends the connection. */
  function confirmUnlink(itemId: string, name: string) {
    const isBroken = accounts.itemErrors.some((itemError) => itemError.itemId === itemId)
    haptics.warn()
    Alert.alert(
      `Unlink ${name}?`,
      `${unlinkWarning(name, overview?.plan ?? null)}${isBroken ? ` If ${name} stopped updating, fix the connection instead.` : ''}`,
      [
        { text: 'Cancel', style: 'cancel' },
        ...(isBroken ? [{ text: 'Fix Connection', onPress: () => addAccount.repairConnection(itemId) }] : []),
        {
          text: 'Unlink',
          style: 'destructive' as const,
          onPress: () => removeMutation.mutate({ itemId }, { onSuccess: () => clearItemCache(itemId) }),
        },
      ],
    )
  }

  function handleRemovePress({ itemId, institutionName: name, usesTofiKey }: Institution) {
    if (usesTofiKey) return confirmUnlink(itemId, name)
    Alert.alert(
      name,
      'Disconnecting stops syncing but keeps the connection, so you can turn it back on any time at no cost.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Disconnect', onPress: () => setDisabled(itemId, true) },
        { text: 'Delete Permanently', style: 'destructive', onPress: () => confirmDelete(itemId, name) },
      ],
    )
  }

  if (isLoading) return <LoadingScreen />

  // In the navigation bar, as on Categories, so the page itself holds only the list.
  const header = (
    <Stack.Screen
      options={{
        headerRight: () => (
          <Pressable
            onPress={addAccount.beginAddAccount}
            disabled={busy}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Add account"
            style={{ opacity: busy ? 0.4 : 1 }}
          >
            <Ionicons name="add" size={26} color={colors.primary} />
          </Pressable>
        ),
      }}
    />
  )

  const linkErrorBanner = linkError ? <ErrorBanner message={linkError} onDismiss={() => setLinkError(null)} /> : null

  const planCard = overview?.plan && !overview.plan.active && access === 'none'
    ? <PlanEndedCard plan={overview.plan} onSubscribe={() => router.push('/(tabs)/settings/plan')} />
    : null

  if (!institutions?.length) {
    return (
      <View className="flex-1">
        {/* No "+" in the bar: the button below is the one way to link. Cleared by name, since the bar
            keeps the last options it was given when the last bank is unlinked. */}
        <Stack.Screen options={{ headerRight: undefined }} />
        {linkErrorBanner ? <View className="px-5 pt-4">{linkErrorBanner}</View> : null}
        {/* No banks to choose between, so straight to Link, as Net Worth's empty state does. */}
        <EmptyPreview
          preview={<InstitutionsOutline />}
          title="No accounts linked yet"
          message={
            access === 'none'
              ? 'A plan connects your banks and investments, so everything updates on its own.'
              : 'Your banks, cards and investments go here.'
          }
          action={{
            label: access === 'none' ? 'See the Plan' : 'Link Account',
            onPress: addAccount.connectFirstAccount,
            loading: isConnecting,
          }}
        />
        <AddAccountFlowSheet flow={addAccount} />
      </View>
    )
  }

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      className="flex-1"
      contentContainerClassName="gap-3 px-5 py-4"
      onScroll={(e) => lazyImages.scrolledTo(e.nativeEvent.contentOffset.y)}
      scrollEventThrottle={16}
      onContentSizeChange={lazyImages.checkAll}
    >
      <LazyImageScope scope={lazyImages}>
      {header}
      {error ? <ErrorBanner message={error} onDismiss={() => setError(null)} /> : null}
      {linkErrorBanner}
      {planCard}

      {institutions.map((item) => {
        const itemAccounts = accountsByItem.get(item.itemId) ?? []
        const logo = itemAccounts[0]?.institutionLogo ?? null
        return (
          <View key={item.id} className="px-4 py-2" style={[shadow.sm, { borderRadius: borderRadius.xl, backgroundColor: colors.surface }]}>
            <View className="flex-row items-center justify-between py-2">
              <View className="flex-1 flex-row items-center gap-3">
                {logo ? (
                  <LazyImage source={{ uri: `data:image/png;base64,${logo}` }} style={{ width: 40, height: 40, borderRadius: 20 }} />
                ) : (
                  <View className="h-10 w-10 items-center justify-center rounded-full bg-surfaceRaised">
                    <Ionicons name="business" size={20} color={colors.textSecondary} />
                  </View>
                )}
                <View className="flex-1 flex-row items-center gap-2">
                  <Text className="shrink font-sansSemi text-base text-textPrimary" numberOfLines={1}>
                    {item.institutionName}
                  </Text>
                  {/* Not syncing: a pill, so the state reads at a glance rather than as a grey aside. */}
                  {item.disabled ? <StatusPill isOn={false} label="Disconnected" /> : null}
                </View>
              </View>
              <Pressable
                onPress={() => handleRemovePress(item)}
                hitSlop={8}
                disabled={busy}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${item.institutionName}`}
              >
                <Ionicons name="trash-outline" size={20} color={colors.expense} />
              </Pressable>
            </View>

            {item.disabled ? (
              // A local flag, so turning it back on needs no Link session and no new Item.
              <Pressable
                onPress={() => setDisabled(item.itemId, false)}
                disabled={busy}
                className="border-t py-3"
                style={{ borderColor: colors.border }}
                accessibilityRole="button"
                accessibilityLabel={`Reconnect ${item.institutionName}`}
              >
                <Text className="font-sansMed text-sm text-primary">Reconnect</Text>
              </Pressable>
            ) : (
              // Update mode with account selection: adding or dropping a card reshapes the
              // existing connection instead of replacing it, so account ids — and every
              // category override and transfer link keyed to them — survive.
              <Pressable
                onPress={() => addAccount.manageInstitution(item.itemId)}
                disabled={busy}
                className="border-t py-3"
                style={{ borderColor: colors.border }}
                accessibilityRole="button"
                accessibilityLabel={`Manage accounts at ${item.institutionName}`}
              >
                <Text className="font-sansMed text-sm text-primary">Manage accounts</Text>
              </Pressable>
            )}

            {(item.disabled ? [] : itemAccounts).map((account) => (
              // The account on the left, its balance on the right — two columns rather than one grey
              // line of mask and balance joined by dots.
              <View
                key={account.account_id}
                className="flex-row items-center gap-3 border-t py-3"
                style={{ borderColor: colors.border }}
              >
                <View className="flex-1">
                  <Text className="font-sansMed text-sm text-textPrimary" numberOfLines={1}>
                    {account.name}
                  </Text>
                  {account.mask ? <Text className="font-sans text-xs text-textPrimary">Ending {account.mask}</Text> : null}
                </View>
                <Text className="font-sansSemi text-sm text-textPrimary" style={{ fontVariant: ['tabular-nums'] }}>
                  {formatAmount(account.balances?.current ?? 0)}
                </Text>
              </View>
            ))}
          </View>
        )
      })}
      <TabBarSpacer />
      {/* Drawn by the sheet host or its own Modal, not in this scroll view, so it can sit anywhere. */}
      <AddAccountFlowSheet flow={addAccount} />
      </LazyImageScope>
    </ScrollView>
  )
}

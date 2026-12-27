import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { Pressable, ScrollView, Text, View } from 'react-native'
import { WalletCards } from 'lucide-react-native'
import { colors, shadow } from '@/constants/theme'
import { BottomSheet } from './BottomSheet'
import { AccountIcon } from '@/components/accounts/AccountRow'
import { isInvestmentAccount, isLiabilityAccount } from '@/lib/accounts/accountType'
import type { Account } from '@/types/domain'

interface AccountsFilterDropdownProps {
  accounts: Account[]
  selectedAccountId: string | null
  onSelect: (accountId: string | null) => void
}

/**
 * The account filter as a white, rimmed, lifted circle the height of a search field, for sitting
 * beside one on a sheet. A page's own filter is in its native header (useAccountFilterButton).
 */
export function AccountsFilterDropdown({ accounts, selectedAccountId, onSelect }: AccountsFilterDropdownProps) {
  const [isOpen, setIsOpen] = useState(false)
  const selectedAccount = selectedAccountId ? accounts.find((a) => a.account_id === selectedAccountId) : undefined

  return (
    <>
      {/* Shadow on the outer view, the clip on the inner one: iOS drops a shadow from a view that
          clips its own content, and the clip is what keeps a square bank logo inside the circle. */}
      <Pressable
        onPress={() => setIsOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={selectedAccount ? `Showing ${selectedAccount.name}. Choose account` : 'Showing all accounts. Choose account'}
        className="h-10 w-10 rounded-full bg-surface"
        style={shadow.sm}
      >
        <View
          className="h-10 w-10 items-center justify-center overflow-hidden rounded-full border"
          style={{ borderColor: colors.borderCard }}
        >
          {/* Narrowed to one account, that account's own mark, so which one is showing is plain. */}
          {selectedAccount ? (
            <AccountIcon
              logo={selectedAccount.institutionLogo}
              variant={accountVariant(selectedAccount)}
              itemId={selectedAccount.itemId}
              size={22}
            />
          ) : (
            <WalletCards size={18} strokeWidth={2} color={colors.textPrimary} />
          )}
        </View>
      </Pressable>

      <AccountFilterSheet
        visible={isOpen}
        onClose={() => setIsOpen(false)}
        accounts={accounts}
        selectedAccountId={selectedAccountId}
        onSelect={onSelect}
      />
    </>
  )
}

/** The list an account filter opens: all accounts, or one. */
export function AccountFilterSheet({
  visible,
  onClose,
  accounts,
  selectedAccountId,
  onSelect,
}: {
  visible: boolean
  onClose: () => void
  accounts: Account[]
  selectedAccountId: string | null
  onSelect: (accountId: string | null) => void
}) {
  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <View className="flex-row items-center justify-between px-5 py-3">
        <Pressable onPress={onClose} hitSlop={8}>
          <Ionicons name="close" size={22} color={colors.textSecondary} />
        </Pressable>
        <Text className="font-display text-md text-textPrimary">Select Account</Text>
        <View style={{ width: 22 }} />
      </View>

      <ScrollView className="px-5">
        <Pressable
          onPress={() => {
            onSelect(null)
            onClose()
          }}
          className="flex-row items-center justify-between py-4 border-b"
          style={{ borderColor: colors.border }}
        >
          <View className="flex-row items-center gap-3">
            {/* Every account at once: a stack of cards in the same tile the fallback glyphs use. */}
            <View className="items-center justify-center rounded-sm" style={{ width: 28, height: 28, backgroundColor: colors.primaryMuted }}>
              <Ionicons name="albums" size={15} color={colors.primary} />
            </View>
            <Text className="font-sansMed text-base text-textPrimary">All</Text>
          </View>
          {selectedAccountId === null ? <Ionicons name="checkmark-circle" size={20} color={colors.primary} /> : null}
        </Pressable>
        {accounts.map((account) => (
          <Pressable
            key={account.account_id}
            onPress={() => {
              onSelect(account.account_id)
              onClose()
            }}
            className="flex-row items-center justify-between py-4 border-b"
            style={{ borderColor: colors.border }}
          >
            {/* The account's bank logo, or its fallback glyph — the same mark it has in the accounts list. */}
            <View className="flex-1 flex-row items-center gap-3">
              <AccountIcon logo={account.institutionLogo} variant={accountVariant(account)} itemId={account.itemId} />
              <Text className="flex-1 font-sansMed text-base text-textPrimary" numberOfLines={1}>
                {account.name}
              </Text>
            </View>
            {selectedAccountId === account.account_id ? (
              <Ionicons name="checkmark-circle" size={20} color={colors.primary} />
            ) : null}
          </Pressable>
        ))}
      </ScrollView>
    </BottomSheet>
  )
}

/** Which fallback glyph an account takes when it has no logo — the accounts list's own grouping. */
function accountVariant(account: Account): 'credit' | 'investment' | 'cash' {
  if (isLiabilityAccount(account)) return 'credit'
  if (isInvestmentAccount(account)) return 'investment'
  return 'cash'
}

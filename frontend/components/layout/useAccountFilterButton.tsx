import { useState } from 'react'
import { Stack } from 'expo-router'
import { colors } from '@/constants/theme'
import { AccountFilterSheet } from '@/components/ui/AccountsFilterDropdown'
import type { Account } from '@/types/domain'

/**
 * The account filter as a native header button, and the sheet it opens. A hook rather than a
 * component because Stack.Toolbar reads its children by type: the button has to be its direct child.
 * While one account is picked the button fills in, in the brand colour, so a narrowed view shows.
 */
export function useAccountFilterButton(
  accounts: Account[],
  selectedAccountId: string | null,
  onSelect: (accountId: string | null) => void,
) {
  const [isOpen, setIsOpen] = useState(false)
  const selected = selectedAccountId ? accounts.find((a) => a.account_id === selectedAccountId) : undefined
  return {
    button: (
      <Stack.Toolbar.Button
        icon={selected ? 'line.3.horizontal.decrease.circle.fill' : 'line.3.horizontal.decrease'}
        tintColor={selected ? colors.primary : undefined}
        accessibilityLabel={selected ? `Showing ${selected.name}. Choose account` : 'Showing all accounts. Choose account'}
        onPress={() => setIsOpen(true)}
      />
    ),
    sheet: (
      <AccountFilterSheet
        visible={isOpen}
        onClose={() => setIsOpen(false)}
        accounts={accounts}
        selectedAccountId={selectedAccountId}
        onSelect={onSelect}
      />
    ),
  }
}

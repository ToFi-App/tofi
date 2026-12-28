import { useState } from 'react'
import { reportError } from '@/lib/observability/log'
import { Text } from 'react-native'
import { ChoiceChip, ChoiceChips } from '@/components/ui/ChoiceChip'
import { FormSection } from '@/components/ui/FormSection'
import { useTransactionGroups } from '@/hooks/useTransactionGroups'
import type { MemberRef } from '@/lib/groups/groups'
import type { TransactionGroup } from '@/types/domain'
import { haptics } from '@/lib/ui/haptics'

/**
 * The transaction sheets' Group field: put this one transaction in a group, move it, or take it
 * out — the easy way to add a Venmo that arrives after the trip. Chips like the subcategory row
 * above it, and applied on tap rather than with the sheet's Save: membership is its own write,
 * independent of the category edits Save commits.
 *
 * Offers the active groups, plus the transaction's own group if that one is resolved, so it can
 * still be taken out. Renders nothing when there are no groups to offer.
 */
/**
 * The group a transaction is in, and whether it's there only through the reimbursement it pays back
 * (effectiveGroupIdByItemId) rather than a membership of its own — the case with nothing to change
 * here, where the transaction sheet shows the group as a pill instead of this field.
 */
export function useItemGroup(itemId: string | null): { group: TransactionGroup | null; isDerived: boolean } {
  const groups = useTransactionGroups()
  const groupId = itemId ? groups.groupIdByItem.get(itemId) ?? null : null
  const group = groupId ? groups.groupById.get(groupId) ?? null : null
  if (!group) return { group: null, isDerived: false }
  const stored = groups.members.some((m) => m.groupId === group.id && (m.plaidTransactionId ?? m.manualTransactionId) === itemId)
  return { group, isDerived: !stored }
}

export function GroupField({ itemId, memberRef }: { itemId: string; memberRef: MemberRef }) {
  const groups = useTransactionGroups()
  const [error, setError] = useState<string | null>(null)
  const currentGroupId = groups.groupIdByItem.get(itemId) ?? null
  const options = groups.groups.filter((g) => g.resolvedAt === null || g.id === currentGroupId)
  const storedMember = currentGroupId
    ? groups.members.find((m) => m.groupId === currentGroupId && (m.plaidTransactionId ?? m.manualTransactionId) === itemId)
    : undefined
  if (options.length === 0) return null

  // In the group only through the reimbursement it pays back (effectiveGroupIdByItemId): there's no
  // membership of its own to change here, so say where it is and how to take it out.
  if (currentGroupId && !storedMember) {
    const name = groups.groupById.get(currentGroupId)?.name ?? 'a group'
    return (
      <FormSection label="Group">
        <Text className="font-sans text-base text-textPrimary">In {name}</Text>
        <Text className="font-sans text-sm text-textSecondary">Because it pays back an expense in that group. Unlink the reimbursement to take it out.</Text>
      </FormSection>
    )
  }

  async function choose(groupId: string | null) {
    if (groupId === currentGroupId) return
    haptics.select()
    setError(null)
    try {
      if (groupId) await groups.addMembers({ groupId, members: [memberRef] })
      else if (storedMember) await groups.removeMember(storedMember)
    } catch (err) {
      reportError('group-field', err)
      // Shown as plain text rather than an ErrorBanner, so it buzzes here itself.
      haptics.error()
      setError("Couldn't update the group.")
    }
  }

  return (
    <FormSection label="Group">
      <ChoiceChips>
        <ChoiceChip label="None" selected={currentGroupId === null} onPress={() => void choose(null)} />
        {options.map((group) => (
          <ChoiceChip
            key={group.id}
            label={group.name}
            selected={group.id === currentGroupId}
            color={group.color}
            onPress={() => void choose(group.id)}
          />
        ))}
      </ChoiceChips>
      {error ? <Text className="font-sans text-sm text-expense">{error}</Text> : null}
    </FormSection>
  )
}

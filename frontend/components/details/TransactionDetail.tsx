import type { ReactNode } from 'react'
import { Pressable, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { colors, hexToRgba } from '@/constants/theme'
import { useAccountMarks } from '@/hooks/useAccountMarks'
import { useAmountsMasked } from '@/hooks/useAmountsMasked'
import { useRowLookups } from '@/hooks/useRowLookups'
import { useSubcategories } from '@/hooks/useSubcategories'
import { AccountMarkChip } from '@/components/accounts/AccountMarkChip'
import { CategoryWell } from '@/components/budgets/BudgetRows'
import { useItemGroup } from '@/components/groups/GroupField'
import { DetailBody } from '@/components/layout/MasterDetail'
import { TransactionLinks, useTransactionEditorActions } from '@/components/transactions/TransactionEditorProvider'
import { Button } from '@/components/ui/Button'
import { ScrollingText } from '@/components/ui/ScrollingText'
import { formatFullDate } from '@/lib/format/date'
import { formatAmount, MASKED_AMOUNT } from '@/lib/format/money'
import { amountSign, transactionAmountColor } from '@/lib/transactions/amountDisplay'
import type { FeedItem } from '@/lib/transactions/resolveFeed'
import { countsTowardTotals } from '@/lib/transactions/totals'
import type { Account, Category } from '@/types/domain'

const VALUE = 'font-sansSemi text-base text-textPrimary'

/**
 * One transaction: what it was, how it's filed, and what it's linked to. Read here and changed in the
 * transaction sheet, so there is one place that saves an edit.
 */
export function TransactionDetail({
  item,
  categoryById,
  accounts,
}: {
  item: FeedItem
  categoryById: Map<string, Category>
  accounts: Account[]
}) {
  const { isMasked } = useAmountsMasked()
  const { openTransaction, openGroup, linkReimbursement } = useTransactionEditorActions()
  const { categoryFor } = useRowLookups(categoryById)
  const accountMarks = useAccountMarks()
  const subcategories = useSubcategories()
  const { group } = useItemGroup(item.id)

  const category = categoryFor(item)
  const subcategory = subcategories.data?.find((s) => s.id === item.subcategoryId)
  const account = accounts.find((a) => a.account_id === item.accountId)
  const amountColor = transactionAmountColor(item)
  // Only a plain purchase: one that's already paid back, or a transfer, has its link below instead.
  const canLinkReimbursement = item.amount > 0 && item.links.length === 0 && countsTowardTotals(item)

  return (
    <DetailBody gap={22}>
      <View className="flex-row items-center gap-3">
        <CategoryWell category={category} size={48} />
        <View className="flex-1 gap-0.5">
          <Text className="font-display text-xl text-textPrimary" accessibilityRole="header">
            {item.merchantName}
          </Text>
          <Text className="font-sansMed text-sm text-textPrimary">{formatFullDate(item.date)}</Text>
        </View>
      </View>

      <Text className="font-display text-3xl" style={{ color: amountColor, fontVariant: ['tabular-nums'] }} numberOfLines={1} adjustsFontSizeToFit>
        {isMasked ? MASKED_AMOUNT : `${amountSign(item)}${formatAmount(Math.abs(item.amount))}`}
      </Text>

      <View style={{ borderBottomWidth: 1, borderColor: colors.border }}>
        <Field label="Category">
          <Text className={VALUE}>{subcategory ? `${category.name}, ${subcategory.name}` : category.name}</Text>
        </Field>
        <Field label="Account">
          <View className="shrink flex-row items-center gap-2">
            <AccountMarkChip mark={item.accountId ? (accountMarks.get(item.accountId) ?? null) : null} ringColor={amountColor} size={20} />
            <View className="shrink">
              <ScrollingText className={VALUE}>{account?.name ?? (item.source === 'manual' ? 'Cash' : 'Unknown')}</ScrollingText>
            </View>
          </View>
        </Field>
        <Field label="Counts toward totals">
          <Text className={VALUE}>{countsTowardTotals(item) ? 'Yes' : 'No'}</Text>
        </Field>
        {item.pending ? (
          <Field label="Status">
            <Text className={VALUE}>Pending</Text>
          </Field>
        ) : null}
        {item.note && item.note !== item.merchantName ? (
          <Field label="Note">
            <Text className={`${VALUE} shrink text-right`}>{item.note}</Text>
          </Field>
        ) : null}
        {group ? (
          <Field label="Group">
            <Pressable
              onPress={() => openGroup(group.id)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={`Open group ${group.name}`}
              className="shrink flex-row items-center gap-1 rounded-full px-3 py-1"
              style={{ backgroundColor: hexToRgba(group.color, 0.14) }}
            >
              <Text className="shrink font-sansSemi text-sm" style={{ color: group.color }}>
                {group.name}
              </Text>
              <Ionicons name="chevron-forward" size={12} color={group.color} />
            </Pressable>
          </Field>
        ) : null}
      </View>

      <TransactionLinks item={item} />

      {canLinkReimbursement ? (
        <View className="gap-3 rounded-2xl p-4" style={{ backgroundColor: colors.primaryMuted }}>
          <View className="gap-1">
            <Text className="font-sansSemi text-base text-textPrimary">Paid for friends?</Text>
            <Text className="font-sans text-sm text-textPrimary">
              Match the money they send back to this purchase, so only your share counts as spending.
            </Text>
          </View>
          <Button label="Link a reimbursement" onPress={() => linkReimbursement(item)} />
        </View>
      ) : null}

      <Button label="Edit" variant="secondary" onPress={() => openTransaction(item)} />
    </DetailBody>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View
      className="flex-row items-center justify-between gap-4 py-2"
      style={{ minHeight: 50, borderTopWidth: 1, borderColor: colors.border }}
    >
      <Text className="font-sans text-base text-textPrimary">{label}</Text>
      {children}
    </View>
  )
}

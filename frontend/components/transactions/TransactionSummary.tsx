import { Pressable, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { AccountMarkChip } from '@/components/accounts/AccountMarkChip'
import { colors, hexToRgba } from '@/constants/theme'
import { useAccountMarks } from '@/hooks/useAccountMarks'
import { formatFullDate } from '@/lib/format/date'
import { formatAmount } from '@/lib/format/money'
import { amountSign, transactionAmountColor } from '@/lib/transactions/amountDisplay'
import { linkPillLabel } from '@/lib/transactions/linkSummary'
import type { FeedItem } from '@/lib/transactions/resolveFeed'

interface TransactionSummaryProps {
  item: FeedItem
  /** The group it belongs to, shown in place of what it's linked to. */
  group?: { id: string; name: string; color: string } | null
  onOpenGroup?: (groupId: string) => void
}

/** The transaction itself, centred at the top of its sheet: which card it hit, what it came to, when. */
export function TransactionSummary({ item, group, onOpenGroup }: TransactionSummaryProps) {
  const accountMark = useAccountMarks().get(item.accountId ?? '') ?? null
  const amountColor = transactionAmountColor(item)
  const pillLabel = linkPillLabel(item)

  return (
    <View className="items-center gap-3 pt-1">
      <AccountMarkChip mark={accountMark} ringColor={amountColor} size={56} />

      <Text className="font-display text-2xl" style={{ color: amountColor }}>
        {amountSign(item)}{formatAmount(Math.abs(item.amount))}
      </Text>
      <Text className="font-sansMed text-sm text-textSecondary">{formatFullDate(item.date)}</Text>

      {item.pending ? (
        <View className="rounded-full px-2.5 py-1" style={{ backgroundColor: hexToRgba(colors.textMuted, 0.14) }}>
          <Text className="font-sansMed text-xs" style={{ color: colors.textMuted }}>
            Pending — not yet reflected in the account balance
          </Text>
        </View>
      ) : null}

      {group ? (
        <Pressable
          onPress={() => onOpenGroup?.(group.id)}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={`Open group ${group.name}`}
          className="flex-row items-center gap-0.5 rounded-full px-2.5 py-1"
          style={{ backgroundColor: hexToRgba(group.color, 0.14) }}
        >
          <Text className="font-sansMed text-xs" numberOfLines={1} style={{ color: group.color }}>
            Group: {group.name}
          </Text>
          <Ionicons name="chevron-forward" size={11} color={group.color} />
        </Pressable>
      ) : pillLabel ? (
        <View className="rounded-full px-2.5 py-1" style={{ backgroundColor: hexToRgba(colors.reimbursed, 0.14) }}>
          <Text className="font-sansMed text-xs" style={{ color: colors.reimbursed }}>{pillLabel}</Text>
        </View>
      ) : null}
    </View>
  )
}

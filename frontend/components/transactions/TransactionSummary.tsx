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
    <View className="items-center gap-2">
      <AccountMarkChip mark={accountMark} ringColor={amountColor} size={56} />

      <Text className="font-display text-2xl" style={{ color: amountColor }}>
        {amountSign(item)}{formatAmount(Math.abs(item.amount))}
      </Text>
      {/* Pending is a state, not something to tap, so it's said beside the date in the same type, as a row says it, not in a pill. */}
      <View className="flex-row items-center gap-2">
        <Text className="font-sansMed text-sm text-textPrimary">{formatFullDate(item.date)}</Text>
        {item.pending ? (
          <View className="flex-row items-center gap-1">
            <Ionicons name="time-outline" size={16} color={colors.textPrimary} />
            <Text className="font-sansMed text-sm text-textPrimary">Pending</Text>
          </View>
        ) : null}
      </View>

      {group ? (
        <Pressable
          onPress={() => onOpenGroup?.(group.id)}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={`Open group ${group.name}`}
          className="h-[32px] flex-row items-center gap-1 rounded-full px-3"
          style={{ backgroundColor: hexToRgba(group.color, 0.14) }}
        >
          <Text className="font-sansMed text-sm" numberOfLines={1} style={{ color: group.color }}>
            Group: {group.name}
          </Text>
          <Ionicons name="chevron-forward" size={12} color={group.color} />
        </Pressable>
      ) : pillLabel ? (
        <View className="h-[32px] justify-center rounded-full px-3" style={{ backgroundColor: hexToRgba(colors.reimbursed, 0.14) }}>
          <Text className="font-sansMed text-sm" style={{ color: colors.reimbursed }}>{pillLabel}</Text>
        </View>
      ) : null}
    </View>
  )
}

import { memo } from 'react'
import { Pressable, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { FrostShadow } from '@/components/widgets/FrostShadow'
import { useFrost, usePageTint } from '@/components/widgets/PageTint'
import { colors, newTabsType, shadow } from '@/constants/theme'
import { MASKED_AMOUNT, formatAmount, formatMaskableAmount } from '@/lib/format/money'
import { useAmountsMasked } from '@/hooks/useAmountsMasked'
import { transactionCountLabel, type GroupSummary } from '@/lib/groups/groups'
import { GroupIcon } from './GroupIcon'

/**
 * The Calendar's Groups card: every ACTIVE group, whatever month is on screen, since an open trip
 * is a to-do until the user resolves it. Not rendered at all when there are none — creating a
 * group lives in the "+" menu, so an empty card would only take up a row.
 *
 * Totals are the whole group's, never the visible month's slice.
 */
function GroupsCardComponent({ summaries, onOpen }: { summaries: GroupSummary[]; onOpen: (groupId: string) => void }) {
  const { isMasked } = useAmountsMasked()
  const isNew = usePageTint() != null
  const frost = useFrost()
  if (summaries.length === 0) return null
  return (
    <View className={`mx-5 rounded-xl bg-surface px-4 ${isNew ? 'mb-6' : 'mb-3'}`} style={frost ?? shadow.sm}>
      <FrostShadow />
      <View className={isNew ? 'pb-3 pt-4' : 'pb-1 pt-3'}>
        <Text
          className={isNew ? undefined : 'font-sansSemi text-base text-textPrimary'}
          style={isNew ? [newTabsType.small, { color: colors.textPrimary }] : undefined}
        >
          Groups
        </Text>
      </View>
      {summaries.map((summary) => (
        <Pressable
          key={summary.group.id}
          onPress={() => onOpen(summary.group.id)}
          accessibilityRole="button"
          accessibilityLabel={`${summary.group.name}, ${transactionCountLabel(summary.items.length)}, ${formatMaskableAmount(summary.net, isMasked)}`}
          className="flex-row items-center gap-3 border-t py-3 active:opacity-70"
          style={{ borderColor: colors.border }}
        >
          <GroupIcon color={summary.group.color} icon={summary.group.icon} />
          <View className="flex-1 gap-0.5">
            <Text className="font-sansSemi text-base text-textPrimary" numberOfLines={1}>
              {summary.group.name}
            </Text>
            <Text className="font-sans text-sm text-textSecondary" numberOfLines={1}>
              {transactionCountLabel(summary.items.length)}
            </Text>
          </View>
          <Text
            className={isNew ? 'font-sansSemi text-base' : 'font-mono text-base'}
            style={{ color: summary.net < 0 ? colors.expense : summary.net > 0 ? colors.income : colors.textPrimary }}
          >
            {isMasked ? MASKED_AMOUNT : `${summary.net > 0 ? '+' : ''}${formatAmount(summary.net)}`}
          </Text>
          <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
        </Pressable>
      ))}
    </View>
  )
}

export const GroupsCard = memo(GroupsCardComponent)

import type { ReactNode } from 'react'
import { Pressable, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { colors } from '@/constants/theme'
import { GROUP_COLORS } from '@/components/accounts/netWorthPalette'
import { GroupCard } from '@/components/networth/GroupCard'
import { ListCardInset } from '@/components/networth/ListCard'
import { usePageTint } from '@/components/widgets/PageTint'
import { formatMaskableAmount } from '@/lib/format/money'

/**
 * Each kind of money's mark and header colours. Cash and investments wear the colours their header
 * bands always had (GROUP_COLORS, the holdings map's scale): warm grey and blue, the band in the
 * lighter shade and the words in the deeper. A grey band takes twice the tint, or it barely shows.
 * What's owed stays rose.
 */
export const GROUP_MARKS = {
  cash: { icon: 'wallet-outline', color: GROUP_COLORS.cash.fill, bandOpacity: 0.2, textColor: GROUP_COLORS.cash.text },
  investments: { icon: 'trending-up', color: GROUP_COLORS.investment.fill, bandOpacity: 0.1, textColor: GROUP_COLORS.investment.text },
  credit: { icon: 'card-outline', color: colors.expense, bandOpacity: undefined, textColor: colors.textPrimary },
} as const

export type AccountGroupKind = keyof typeof GROUP_MARKS

/**
 * One kind of money on the Overview — cash, investments, credit — as a GroupCard: its mark, name and
 * total on the header line, and its accounts under it. Tapping the header folds the card down to it.
 */
export function AccountGroup({
  kind,
  title,
  total,
  isMasked,
  isOpen,
  onToggle,
  children,
}: {
  kind: AccountGroupKind
  title: string
  total: number
  isMasked: boolean
  isOpen: boolean
  onToggle: () => void
  children: ReactNode
}) {
  const mark = GROUP_MARKS[kind]
  // On a tinted page every kind shares the one Accounts widget, so a group is a quiet line over its rows.
  if (usePageTint() != null) {
    return (
      <View>
        <Pressable
          onPress={onToggle}
          accessibilityRole="button"
          accessibilityLabel={`${title}, ${formatMaskableAmount(total, isMasked)}`}
          accessibilityState={{ expanded: isOpen }}
          className="flex-row items-center gap-1.5 px-4 pb-1 pt-3"
        >
          <Text className="font-sansSemi text-sm text-textSecondary">{title}</Text>
          <Ionicons name={isOpen ? 'chevron-down' : 'chevron-forward'} size={12} color={colors.textSecondary} />
          <Text className="ml-auto font-sansSemi text-sm text-textSecondary" style={{ fontVariant: ['tabular-nums'] }}>
            {formatMaskableAmount(total, isMasked)}
          </Text>
        </Pressable>
        {isOpen ? <ListCardInset.Provider value>{children}</ListCardInset.Provider> : null}
      </View>
    )
  }
  return (
    <GroupCard
      icon={mark.icon}
      color={mark.color}
      bandOpacity={mark.bandOpacity}
      textColor={mark.textColor}
      title={title}
      onPress={onToggle}
      accessibilityLabel={`${title}, ${formatMaskableAmount(total, isMasked)}`}
      accessibilityState={{ expanded: isOpen }}
      right={
        <>
          <Text className="font-sansSemi text-sm" style={{ color: mark.textColor, fontVariant: ['tabular-nums'] }}>
            {formatMaskableAmount(total, isMasked)}
          </Text>
          <Ionicons name={isOpen ? 'chevron-down' : 'chevron-forward'} size={13} color={colors.textMuted} />
        </>
      }
    >
      {isOpen ? children : null}
    </GroupCard>
  )
}

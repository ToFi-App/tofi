import type { ReactNode } from 'react'
import { Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { CategoryIcon } from '@/components/categories/CategoryIcon'
import { LazyImage } from '@/components/ui/LazyImage'
import { Widget } from '@/components/widgets/Widget'
import { colors, newTabs } from '@/constants/theme'
import { useAccounts } from '@/hooks/useAccounts'
import { useCategories } from '@/hooks/useCategories'

const MARK = 44
const SHOWN_BANKS = 3
const SHOWN_CATEGORIES = 4

/** A round mark overlapping the one before it, ringed in the card's white. */
function Mark({ index, color, children }: { index: number; color: string; children: ReactNode }) {
  return (
    <View
      className="items-center justify-center overflow-hidden"
      style={{ width: MARK, height: MARK, borderRadius: MARK / 2, borderWidth: 3, borderColor: colors.surface, backgroundColor: color, marginLeft: index > 0 ? -10 : -3 }}
    >
      {children}
    </View>
  )
}

/** The banks linked, by their logos, and whether they're all up to date. */
export function BanksWidget({ onPress }: { onPress: () => void }) {
  const { data, itemErrors } = useAccounts()
  // One mark for each institution, however many accounts it holds.
  const banks = [...new Map((data ?? []).filter((a) => a.itemId).map((a) => [a.itemId, a.institutionLogo])).values()]
  const count = banks.length + itemErrors.length
  const isBroken = itemErrors.length > 0
  const status = count === 0 ? 'Link your first' : isBroken ? 'Needs attention' : 'All up to date'
  return (
    <Widget grow icon="link" title="Banks" color={newTabs.gradients.blue[1]} onPress={onPress} accessibilityLabel={`Linked institutions. ${count} linked. ${status}`}>
      <View className="my-3 flex-row" style={{ height: MARK }}>
        {count === 0 ? (
          <Mark index={0} color={colors.primaryMuted}>
            <Ionicons name="add" size={20} color={colors.primary} />
          </Mark>
        ) : (
          banks.slice(0, SHOWN_BANKS).map((logo, i) => (
            <Mark key={i} index={i} color={logo ? colors.surfaceRaised : newTabs.gradients.blue[0]}>
              {logo ? (
                <LazyImage source={{ uri: `data:image/png;base64,${logo}` }} style={{ width: MARK - 14, height: MARK - 14 }} resizeMode="contain" />
              ) : (
                <Ionicons name="business" size={18} color={colors.textInverse} />
              )}
            </Mark>
          ))
        )}
        {count > SHOWN_BANKS ? (
          <Mark index={SHOWN_BANKS} color={colors.surfaceRaised}>
            <Text className="font-sansSemi text-sm text-textSecondary">+{count - SHOWN_BANKS}</Text>
          </Mark>
        ) : null}
      </View>
      <Text className="font-sansSemi text-base text-textPrimary">{count === 0 ? 'None yet' : `${count} linked`}</Text>
      <View className="flex-row items-center gap-1.5">
        {count > 0 ? <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: isBroken ? colors.warning : colors.income }} /> : null}
        <Text className="font-sansMed text-sm text-textSecondary">{status}</Text>
      </View>
    </Widget>
  )
}

/** The categories, by the first few's own icons and colours. */
export function CategoriesLinkWidget({ onPress }: { onPress: () => void }) {
  const { data } = useCategories()
  return (
    <Widget grow icon="pricetags" title="Categories" color={newTabs.gradients.orange[1]} onPress={onPress} accessibilityLabel="Categories. Customize names, icons and colors">
      <View className="my-3 flex-row" style={{ height: MARK }}>
        {(data ?? []).slice(0, SHOWN_CATEGORIES).map((category, i) => (
          <Mark key={category.id} index={i} color={category.color}>
            <CategoryIcon icon={category.icon} size={18} color={colors.textInverse} />
          </Mark>
        ))}
      </View>
      <Text className="font-sansSemi text-base text-textPrimary">Customize</Text>
      <Text className="font-sansMed text-sm text-textSecondary" numberOfLines={1}>
        Icons and colors
      </Text>
    </Widget>
  )
}

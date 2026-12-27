import type { ReactNode } from 'react'
import { Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { AddAccountFlowSheet } from '@/components/accounts/AddAccountFlowSheet'
import { CategoryIcon } from '@/components/categories/CategoryIcon'
import { Bone, EmptyPreview } from '@/components/emptyStates/EmptyPreview'
import { HeroBackground } from '@/components/home/HeroBackground'
import { Card } from '@/components/ui/Card'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { LoadErrorBanner } from '@/components/ui/LoadErrorBanner'
import { TileIcon } from '@/components/ui/TileIcon'
import { borderRadius, categoryColors, colors, heroGradient, hexToRgba, pageBackdrop } from '@/constants/theme'
import { useAddAccountFlow } from '@/hooks/useAddAccountFlow'
import { useSubscription } from '@/hooks/useSubscription'

const CATEGORIES = [
  { name: 'Food & Drink', icon: 'food-and-drink', color: categoryColors.foodAndDrink, share: 5, amount: 56 },
  { name: 'Shopping', icon: 'shopping', color: categoryColors.shopping, share: 3, amount: 64 },
  { name: 'Transport', icon: 'transport', color: categoryColors.transport, share: 2, amount: 44 },
]

/** Home before any account is linked, with linking one started right here. */
export function HomeEmpty() {
  const insets = useSafeAreaInsets()
  const flow = useAddAccountFlow()
  const { access } = useSubscription()

  return (
    <View style={{ flex: 1, backgroundColor: pageBackdrop.stops[0] }}>
      <EmptyPreview
        preview={<HomeOutline topInset={insets.top} />}
        title="See where your money goes"
        message="Link an account and ToFi sorts your spending into categories."
        action={{
          label: access === 'none' ? 'See the Plan' : 'Link Account',
          onPress: flow.connectFirstAccount,
          loading: flow.isConnecting,
        }}
      />
      {/* Accounts that failed to load look like none at all from here, so that is said too. */}
      <View className="gap-3" pointerEvents="box-none" style={{ position: 'absolute', top: insets.top + 12, left: 20, right: 20 }}>
        {flow.error ? <ErrorBanner message={flow.error} onDismiss={() => flow.setError(null)} /> : null}
        <LoadErrorBanner message="Something went wrong loading your data." />
      </View>
      <AddAccountFlowSheet flow={flow} />
    </View>
  )
}

/** Home's Summary in outline: the month's net on the mint, then the budget and expenses cards. */
function HomeOutline({ topInset }: { topInset: number }) {
  return (
    <View>
      <View>
        <HeroBackground />
        <View className="items-center gap-4" style={{ paddingTop: topInset + 28, paddingBottom: 56 }}>
          <Text className="font-sansSemi text-sm" style={{ color: heroGradient.ink }}>
            Net this month
          </Text>
          <Bone width={190} height={36} color={colors.surface} />
          <View className="flex-row gap-2">
            <FlowOutline icon="arrow-down" color={colors.income} label="In" />
            <FlowOutline icon="arrow-up" color={colors.expense} label="Out" />
          </View>
        </View>
      </View>

      <View
        className="gap-3 px-5 pt-5"
        style={{
          marginTop: -24,
          borderTopLeftRadius: borderRadius.xl,
          borderTopRightRadius: borderRadius.xl,
          backgroundColor: pageBackdrop.sheet.stops[0],
        }}
      >
        <Card style={{ padding: 16, gap: 14 }}>
          <CardHead icon={<TileIcon name="wallet" color={colors.primary} />} title="Budget" />
          <Bone width={130} height={24} />
          <View className="overflow-hidden rounded-full" style={{ height: 12, backgroundColor: colors.surfaceRaised }}>
            <View style={{ width: '58%', height: 12, borderRadius: 6, backgroundColor: hexToRgba(colors.primary, 0.35) }} />
          </View>
        </Card>

        <Card style={{ padding: 16, gap: 12 }}>
          <CardHead icon={<TileIcon name="arrow-up" color={colors.expense} />} title="Expenses" />
          <View className="flex-row overflow-hidden rounded-full" style={{ height: 8, gap: 2 }}>
            {CATEGORIES.map(({ name, color, share }) => (
              <View key={name} style={{ flex: share, backgroundColor: hexToRgba(color, 0.6) }} />
            ))}
          </View>
          <View>
            {CATEGORIES.map(({ name, icon, color, amount }, i) => (
              <View
                key={name}
                className="flex-row items-center gap-3 py-2"
                style={i > 0 ? { borderTopWidth: 1, borderColor: colors.border } : undefined}
              >
                <View className="items-center justify-center rounded-full" style={{ width: 26, height: 26, backgroundColor: hexToRgba(color, 0.2) }}>
                  <CategoryIcon icon={icon} size={13} color={color} />
                </View>
                <Text className="flex-1 font-sans text-sm text-textPrimary">{name}</Text>
                <Bone width={amount} />
              </View>
            ))}
          </View>
        </Card>
      </View>
    </View>
  )
}

function CardHead({ icon, title }: { icon: ReactNode; title: string }) {
  return (
    <View className="flex-row items-center gap-2">
      {icon}
      <Text className="flex-1 font-sansSemi text-base text-textPrimary">{title}</Text>
      <Bone width={64} />
    </View>
  )
}

function FlowOutline({ icon, color, label }: { icon: 'arrow-down' | 'arrow-up'; color: string; label: string }) {
  return (
    <View className="flex-row items-center gap-2 rounded-full px-3 py-1.5" style={{ backgroundColor: hexToRgba(colors.surface, 0.75) }}>
      <Ionicons name={icon} size={13} color={color} />
      <Text className="font-sansMed text-sm text-textPrimary">{label}</Text>
      <Bone width={48} />
    </View>
  )
}

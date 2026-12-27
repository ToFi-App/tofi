import type { ReactNode } from 'react'
import { Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Circle } from 'react-native-svg'
import { AddAccountFlowSheet } from '@/components/accounts/AddAccountFlowSheet'
import { CategoryIcon } from '@/components/categories/CategoryIcon'
import { Bone, EmptyPreview } from '@/components/emptyStates/EmptyPreview'
import { Card } from '@/components/ui/Card'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { LoadErrorBanner } from '@/components/ui/LoadErrorBanner'
import { TileIcon } from '@/components/ui/TileIcon'
import { categoryColors, colors, hexToRgba, pageBackdrop } from '@/constants/theme'
import { useAddAccountFlow } from '@/hooks/useAddAccountFlow'
import { useSubscription } from '@/hooks/useSubscription'

const CATEGORIES = [
  { name: 'Food & Drink', icon: 'food-and-drink', color: categoryColors.foodAndDrink, share: 5, amount: 56 },
  { name: 'Shopping', icon: 'shopping', color: categoryColors.shopping, share: 3, amount: 64 },
  { name: 'Transport', icon: 'transport', color: categoryColors.transport, share: 2, amount: 44 },
]

const RING_SIZE = 84
const RING_STROKE = 9
const SPENDING_BARS = [16, 26, 20, 38, 30, 46]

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

/**
 * Home's cards in outline: budget, savings, spending and expenses. It leaves out the month's net above
 * them, which with no figure to show was a blank pill on a gradient.
 */
function HomeOutline({ topInset }: { topInset: number }) {
  return (
    <View className="gap-3 px-5" style={{ paddingTop: topInset + 16 }}>
      <Text className="font-sansSemi text-md text-textPrimary">Overview</Text>

      <Card style={{ padding: 16, gap: 14 }}>
        <CardHead icon={<TileIcon name="wallet" color={colors.primary} />} title="Budget" />
        <Bone width={130} height={24} />
        <View className="overflow-hidden rounded-full" style={{ height: 12, backgroundColor: colors.surfaceRaised }}>
          <View style={{ width: '58%', height: 12, borderRadius: 6, backgroundColor: hexToRgba(colors.primary, 0.35) }} />
        </View>
      </Card>

      <View className="flex-row gap-3">
        <Card grow style={{ padding: 14, gap: 12 }}>
          <TileHead icon="leaf" color={colors.income} title="Savings rate" />
          <View className="items-center">
            <RingOutline />
          </View>
        </Card>
        <Card grow style={{ padding: 14, gap: 12 }}>
          <TileHead icon="stats-chart" color={colors.primary} title="Spending" />
          <Bone width={84} height={18} />
          <View className="flex-1 flex-row items-end gap-1.5">
            {SPENDING_BARS.map((height, i) => (
              <View key={i} className="flex-1 rounded-sm" style={{ height, backgroundColor: hexToRgba(colors.primary, 0.3) }} />
            ))}
          </View>
        </Card>
      </View>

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

function TileHead({ icon, color, title }: { icon: 'leaf' | 'stats-chart'; color: string; title: string }) {
  return (
    <View className="flex-row items-center gap-2">
      <TileIcon name={icon} color={color} />
      <Text className="shrink font-sansSemi text-base text-textPrimary" numberOfLines={1}>
        {title}
      </Text>
    </View>
  )
}

/** The savings ring about a third full, a bar in its middle for the rate. */
function RingOutline() {
  const centre = RING_SIZE / 2
  const radius = centre - RING_STROKE / 2
  const length = 2 * Math.PI * radius
  return (
    <View className="items-center justify-center" style={{ width: RING_SIZE, height: RING_SIZE }}>
      <Svg width={RING_SIZE} height={RING_SIZE} style={{ position: 'absolute' }}>
        <Circle cx={centre} cy={centre} r={radius} fill="none" stroke={colors.surfaceRaised} strokeWidth={RING_STROKE} />
        <Circle
          cx={centre}
          cy={centre}
          r={radius}
          fill="none"
          stroke={colors.income}
          strokeOpacity={0.35}
          strokeWidth={RING_STROKE}
          strokeLinecap="round"
          strokeDasharray={`${length * 0.35} ${length}`}
          transform={`rotate(-90 ${centre} ${centre})`}
        />
      </Svg>
      <Bone width={34} />
    </View>
  )
}

import { useState } from 'react'
import { Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg'
import { Bone } from '@/components/emptyStates/EmptyPreview'
import { borderRadius, colors, shadow } from '@/constants/theme'

const CHART_HEIGHT = 170
/** A believable climb: how high the line sits at evenly spaced points, 0 to 1. */
const CLIMB = [0.16, 0.22, 0.18, 0.3, 0.26, 0.4, 0.48, 0.42, 0.56, 0.62, 0.58, 0.74, 0.88]
/** Name and amount widths of the rows, uneven as real ones are. */
const ROWS = [
  { name: 128, detail: 72, amount: 76 },
  { name: 96, detail: 88, amount: 62 },
  { name: 144, detail: 64, amount: 70 },
]

/** The chart's line in the green it's drawn in when up, faint enough to read as a sketch. */
function ChartOutline() {
  const [width, setWidth] = useState(0)
  const points = CLIMB.map((level, i) => `${(i / (CLIMB.length - 1)) * width},${CHART_HEIGHT * (1 - level)}`)
  const line = `M${points.join(' L')}`
  return (
    <View style={{ height: CHART_HEIGHT }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 ? (
        <Svg width={width} height={CHART_HEIGHT}>
          <Defs>
            <LinearGradient id="emptyChartFill" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={colors.gain} stopOpacity={0.14} />
              <Stop offset="1" stopColor={colors.gain} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Path d={`${line} L${width},${CHART_HEIGHT} L0,${CHART_HEIGHT} Z`} fill="url(#emptyChartFill)" />
          <Path d={line} fill="none" stroke={colors.gain} strokeOpacity={0.45} strokeWidth={2} strokeLinejoin="round" />
        </Svg>
      ) : null}
    </View>
  )
}

/** Either Net Worth view in outline: the balance, its chart, and a card of rows under it. */
export function BalanceOutline({ listTitle }: { listTitle: string }) {
  return (
    <View className="pt-3">
      <View className="gap-3 px-5">
        <Bone width={190} height={32} />
        <Bone width={120} height={12} />
      </View>
      <View className="pt-4">
        <ChartOutline />
      </View>
      <View className="gap-3 px-5 pt-6">
        <Text className="font-display text-md text-textPrimary">{listTitle}</Text>
        <View className="rounded-lg px-4" style={[shadow.sm, { backgroundColor: colors.surface }]}>
          {ROWS.map(({ name, detail, amount }, i) => (
            <View
              key={name}
              className="flex-row items-center gap-3 py-3"
              style={i > 0 ? { borderTopWidth: 1, borderColor: colors.primaryHairline } : undefined}
            >
              <Bone width={28} height={28} />
              <View className="flex-1 gap-2">
                <Bone width={name} />
                <Bone width={detail} height={8} />
              </View>
              <Bone width={amount} />
            </View>
          ))}
        </View>
      </View>
    </View>
  )
}

const BANKS = [
  { name: 120, icon: 'business', accounts: ROWS.slice(0, 2) },
  { name: 148, icon: 'card', accounts: ROWS.slice(2) },
  { name: 104, icon: 'trending-up', accounts: ROWS.slice(0, 2) },
] as const

/** Linked Institutions in outline: a card per bank, its accounts and balances inside. */
export function InstitutionsOutline() {
  return (
    <View className="gap-3 px-5 py-4">
      {BANKS.map(({ name, icon, accounts }) => (
        <View key={name} className="px-4 py-2" style={[shadow.sm, { borderRadius: borderRadius.xl, backgroundColor: colors.surface }]}>
          <View className="flex-row items-center gap-3 py-2">
            <View className="h-10 w-10 items-center justify-center rounded-full" style={{ backgroundColor: colors.primaryMuted }}>
              <Ionicons name={icon} size={18} color={colors.primary} />
            </View>
            <Bone width={name} height={12} />
          </View>
          {accounts.map((account) => (
            <View key={account.name} className="flex-row items-center gap-3 border-t py-3" style={{ borderColor: colors.border }}>
              <View className="flex-1 gap-2">
                <Bone width={account.name} />
                <Bone width={account.detail} height={8} />
              </View>
              <Bone width={account.amount} />
            </View>
          ))}
        </View>
      ))}
    </View>
  )
}

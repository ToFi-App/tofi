import { Text, View } from 'react-native'
import { LinearGradient as Gradient } from 'expo-linear-gradient'
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg'
import { TABULAR, Widget } from '@/components/widgets/Widget'
import { colors, newTabs, newTabsType } from '@/constants/theme'
import { useAmountsMasked } from '@/hooks/useAmountsMasked'
import { arcPath, pointOnCircle } from '@/lib/charts/arc'
import { wholeDollars } from '@/lib/format/money'
import { ringSweeps, topShares, type Share } from '@/lib/home/widgets'
import { vividPair } from '@/lib/ui/vividPair'

const SIZE = 128
const STROKE = 17
const RADIUS = (SIZE - STROKE) / 2 - 1
const ROWS = 5
/** Degrees a slice gives up at each end, for its rounded caps and the gap to the next. */
const CAP = (STROKE / 2 / RADIUS) * (180 / Math.PI)

/** Where the month's money went: the biggest categories round a ring, each with its amount beside it. */
export function CategoriesWidget({ categories, onPress }: { categories: Share[]; onPress: () => void }) {
  const { isMasked } = useAmountsMasked()
  const shares = topShares(categories, ROWS, colors.borderStrong)
  const total = shares.reduce((sum, s) => sum + s.amount, 0)
  if (total <= 0) return null

  const sweeps = ringSweeps(shares.map((share) => share.amount), (CAP + 1) * 2 + 1)
  let angle = -90
  const slices = shares.map((share, i) => {
    const sweep = sweeps[i]
    const path = arcPath(SIZE / 2, SIZE / 2, RADIUS, angle + CAP + 1, angle + sweep - CAP - 1)
    // Light where the slice starts and deep at its far side, as the other rings run.
    const from = pointOnCircle(SIZE / 2, SIZE / 2, SIZE / 2, angle)
    const to = pointOnCircle(SIZE / 2, SIZE / 2, SIZE / 2, angle + Math.min(180, sweep))
    angle += sweep
    const pair: readonly [string, string] = share.id === 'other' ? newTabs.rest : vividPair(share.color)
    return { ...share, path, from, to, pair, fill: `url(#slice-${i})` }
  })
  const [biggest] = slices

  return (
    <Widget icon="pie-chart" title="Where it went" color={newTabs.gradients.violet[1]} note="See all" onPress={onPress} accessibilityLabel={`Where it went. ${shares.map((s) => `${s.name} ${wholeDollars(s.amount, isMasked)}`).join(', ')}. See all`}>
      <View className="mt-3 flex-row items-center gap-5">
        <View className="items-center justify-center" style={{ width: SIZE, height: SIZE }}>
          <Svg width={SIZE} height={SIZE} style={{ position: 'absolute' }}>
            <Defs>
              {slices.map(({ id, from, to, pair }, i) => (
                <LinearGradient key={id} id={`slice-${i}`} x1={from.x} y1={from.y} x2={to.x} y2={to.y} gradientUnits="userSpaceOnUse">
                  <Stop offset="0" stopColor={pair[0]} />
                  <Stop offset="1" stopColor={pair[1]} />
                </LinearGradient>
              ))}
            </Defs>
            {slices.length === 1 ? (
              <Path d={arcPath(SIZE / 2, SIZE / 2, RADIUS, -90, 270)} fill="none" stroke={biggest.fill} strokeWidth={STROKE} />
            ) : (
              slices.map((slice) => <Path key={slice.id} d={slice.path} fill="none" stroke={slice.fill} strokeWidth={STROKE} strokeLinecap="round" />)
            )}
          </Svg>
          <Text style={[newTabsType.small, TABULAR, { color: colors.textPrimary }]}>{Math.round((biggest.amount / total) * 100)}%</Text>
          <Text className="font-sansMed text-xs text-textSecondary" style={{ maxWidth: SIZE - STROKE * 2 - 16 }} numberOfLines={1}>
            {biggest.name}
          </Text>
        </View>
        <View className="flex-1 gap-2">
          {slices.map((share) => (
            <View key={share.id} className="flex-row items-center gap-2">
              <Gradient colors={share.pair} style={{ width: 10, height: 10, borderRadius: 5 }} />
              <Text className="shrink font-sansMed text-sm text-textPrimary" numberOfLines={1}>
                {share.name}
              </Text>
              <Text className="ml-auto font-sansSemi text-sm text-textPrimary" style={TABULAR}>
                {wholeDollars(share.amount, isMasked)}
              </Text>
            </View>
          ))}
        </View>
      </View>
    </Widget>
  )
}

import { Text, View } from 'react-native'
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg'
import { TABULAR, Widget } from '@/components/widgets/Widget'
import { colors, newTabs, newTabsType } from '@/constants/theme'
import { useAmountsMasked } from '@/hooks/useAmountsMasked'
import { arcPath, pointOnCircle } from '@/lib/charts/arc'
import { wholeDollars } from '@/lib/format/money'
import { formatSavingsRate, savingsRate } from '@/lib/home/savingsRate'
import { gaugePosition } from '@/lib/home/widgets'

const WIDTH = 116
const HEIGHT = 104
const RADIUS = 48
const STROKE = 12
const CENTRE = { x: WIDTH / 2, y: 58 }
/** The gauge's ends, in degrees clockwise from three o'clock: open at the bottom. */
const START = 150
const SWEEP = 240

/**
 * How much of what came in was kept, on a gauge from −100% (red) through breaking even at the top to all of
 * it (green). With nothing in yet, the gauge is empty and says so.
 */
export function SavingsWidget({ income, expense }: { income: number; expense: number }) {
  const { isMasked } = useAmountsMasked()
  const rate = savingsRate(income, expense)
  const kept = income - expense
  const caption = rate == null ? 'No income yet' : `${wholeDollars(Math.abs(kept), isMasked)} ${kept < 0 ? 'over income' : 'kept'}`
  const marker = rate == null ? null : pointOnCircle(CENTRE.x, CENTRE.y, RADIUS, START + SWEEP * gaugePosition(rate))
  const label = rate == null ? '—' : formatSavingsRate(rate)
  const track = arcPath(CENTRE.x, CENTRE.y, RADIUS, START, START + SWEEP)

  return (
    <Widget
      grow
      icon="leaf"
      title="Savings"
      color={colors.income}
      accessibilityLabel={rate == null ? 'Savings rate. No income yet this month' : `Savings rate ${formatSavingsRate(rate, { spoken: true })} of income. ${caption}`}
    >
      <View className="mt-3 items-center gap-2">
        <View style={{ width: WIDTH, height: HEIGHT }}>
          <Svg width={WIDTH} height={HEIGHT}>
            <Defs>
              <LinearGradient id="savings-gauge" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor={newTabs.gradients.rose[1]} />
                <Stop offset="0.5" stopColor={newTabs.gradients.amber[0]} />
                <Stop offset="1" stopColor={newTabs.gradients.green[1]} />
              </LinearGradient>
            </Defs>
            <Path d={track} fill="none" stroke={rate == null ? newTabs.rule : 'url(#savings-gauge)'} strokeWidth={STROKE} strokeLinecap="round" />
            {marker ? <Circle cx={marker.x} cy={marker.y} r={6} fill={colors.textPrimary} stroke={colors.surface} strokeWidth={3.5} /> : null}
          </Svg>
          <View className="absolute inset-x-0 items-center" style={{ top: CENTRE.y - 12 }}>
            {/* Clear of the marker at either end, however long the rate is. */}
            <Text
              style={[newTabsType.small, TABULAR, { color: colors.textPrimary, maxWidth: RADIUS * 2 - STROKE - 14 }, label.length > 5 ? { fontSize: 15 } : null]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.6}
            >
              {label}
            </Text>
          </View>
        </View>
        <Text className="font-sansMed text-sm text-textSecondary" style={TABULAR} numberOfLines={1}>
          {caption}
        </Text>
      </View>
    </Widget>
  )
}

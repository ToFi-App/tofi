import { Text, View } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { TABULAR, Widget } from '@/components/widgets/Widget'
import { colors, hexToRgba, newTabs, newTabsType } from '@/constants/theme'
import { useAmountsMasked } from '@/hooks/useAmountsMasked'
import { arcPath } from '@/lib/charts/arc'
import { wholeDollars } from '@/lib/format/money'
import { formatSavingsRate, savingsRate } from '@/lib/home/savingsRate'

const WIDTH = 116
const HEIGHT = 104
const RADIUS = 48
const STROKE = 12
const CENTRE = { x: WIDTH / 2, y: 58 }
/** The gauge's ends, in degrees clockwise from three o'clock: open at the bottom. */
const START = 150
const SWEEP = 240

/**
 * How much of what came in was kept, filling a gauge in green. Spending past the income fills it in rose instead, by
 * how far past. With nothing in yet, the gauge is empty and says so.
 */
export function SavingsWidget({ income, expense }: { income: number; expense: number }) {
  const { isMasked } = useAmountsMasked()
  const rate = savingsRate(income, expense)
  const kept = income - expense
  const caption = rate == null ? 'No income yet' : `${wholeDollars(Math.abs(kept), isMasked)} ${kept < 0 ? 'over' : 'kept'}`
  const color = kept < 0 ? colors.expense : colors.income
  const filled = Math.min(1, Math.abs(rate ?? 0))
  const label = rate == null ? '—' : formatSavingsRate(rate)
  const track = arcPath(CENTRE.x, CENTRE.y, RADIUS, START, START + SWEEP)

  return (
    <Widget
      grow
      icon="leaf"
      title="Savings"
      color={rate == null ? colors.income : color}
      accessibilityLabel={rate == null ? 'Savings rate. No income yet this month' : `Savings rate ${formatSavingsRate(rate, { spoken: true })} of income. ${caption}`}
    >
      <View className="mt-3 items-center gap-2">
        <View style={{ width: WIDTH, height: HEIGHT }}>
          <Svg width={WIDTH} height={HEIGHT}>
            <Path d={track} fill="none" stroke={rate == null ? newTabs.rule : hexToRgba(color, 0.14)} strokeWidth={STROKE} strokeLinecap="round" />
            {filled > 0 ? <Path d={arcPath(CENTRE.x, CENTRE.y, RADIUS, START, START + SWEEP * filled)} fill="none" stroke={color} strokeWidth={STROKE} strokeLinecap="round" /> : null}
          </Svg>
          <View className="absolute inset-x-0 items-center" style={{ top: CENTRE.y - 12 }}>
            {/* Clear of the gauge at either side, however long the rate is. */}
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

import { useState } from 'react'
import { Text, View } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg'
import { TABULAR, Widget } from '@/components/widgets/Widget'
import { colors, fontFamily, newTabs, newTabsType } from '@/constants/theme'
import { useAmountsMasked } from '@/hooks/useAmountsMasked'
import { totalThrough, type MonthComparison } from '@/lib/budgets/monthComparison'
import { formatAxisAmount, monotoneLine, niceScale } from '@/lib/charts/lineChart'
import { wholeDollars } from '@/lib/format/money'
import { monthName, shiftMonth, type YearMonth } from '@/lib/transactions/filterByMonth'

const PLOT_HEIGHT = 112
const DAYS_HEIGHT = 22
/** Room at the right for the amounts beside the gridlines. */
const AXIS_WIDTH = 36
/** Room for the dot over the top gridline, and beside the 1st. */
const TOP = 8
const LEFT = 7
const [LINE_START, LINE_END] = newTabs.gradients.teal
/** Closer than this share of last month is "about the same". */
const ABOUT_THE_SAME = 0.02

/**
 * The month's spending adding up day by day, over last month's as a dotted line. Touching it reads that
 * day; amounts on the axis go when amounts are hidden, and the shape stays.
 */
export function SpendingWidget({ month, comparison }: { month: YearMonth; comparison: MonthComparison }) {
  const [width, setWidth] = useState(0)
  const [touchedDay, setTouchedDay] = useState<number | null>(null)
  const { isMasked } = useAmountsMasked()
  const { current, previous } = comparison
  const previousMonth = shiftMonth(month, -1)
  const daysInMonth = new Date(month.year, month.month, 0).getDate()
  const throughDay = current.at(-1)?.day ?? 0
  const day = touchedDay ?? throughDay
  const spent = totalThrough(current, day)
  const before = totalThrough(previous, day)

  const highest = Math.max(current.at(-1)?.total ?? 0, previous.at(-1)?.total ?? 0)
  const ticks = niceScale(highest, 2)
  const plotWidth = Math.max(0, width - AXIS_WIDTH)
  const x = (d: number) => LEFT + ((d - 1) / (daysInMonth - 1)) * (plotWidth - LEFT)
  const y = (amount: number) => TOP + (1 - amount / ticks[ticks.length - 1]) * (PLOT_HEIGHT - TOP)
  const line = (points: typeof current) => monotoneLine(points.filter((p) => p.day <= daysInMonth).map((p) => ({ x: x(p.day), y: y(p.total) })))
  const thisLine = line(current)

  const gap = spent - before
  const versus =
    (previous.at(-1)?.total ?? 0) <= 0
      ? null
      : Math.abs(gap) <= before * ABOUT_THE_SAME
        ? `about the same as ${monthName(previousMonth)}`
        : `${wholeDollars(Math.abs(gap), isMasked)} ${gap < 0 ? 'less' : 'more'} than ${monthName(previousMonth)}`

  const read = (at: number) => {
    if (plotWidth <= 0 || throughDay === 0) return
    setTouchedDay(Math.min(throughDay, Math.max(1, Math.round(((at - LEFT) / (plotWidth - LEFT)) * (daysInMonth - 1)) + 1)))
  }
  // Claims a sideways drag before Home's own swipe does, and lets go of a vertical one so the page scrolls.
  const touch = Gesture.Pan()
    .maxPointers(1)
    .activeOffsetX([-4, 4])
    .failOffsetY([-10, 10])
    .onBegin((e) => read(e.x))
    .onUpdate((e) => read(e.x))
    .onFinalize(() => setTouchedDay(null))
    .runOnJS(true)

  return (
    <Widget icon="trending-up" title="Spending" color={colors.primary} note={touchedDay ? `${monthName(month).slice(0, 3)} ${day}` : monthName(month)}>
      <View className="mt-1 flex-row items-baseline gap-2">
        <Text style={[newTabsType.figure, TABULAR, { color: colors.textPrimary }]}>{wholeDollars(spent, isMasked)}</Text>
        {versus ? (
          <Text className="shrink font-sansMed text-sm text-textSecondary" style={TABULAR} numberOfLines={1}>
            {versus}
          </Text>
        ) : null}
      </View>
      <GestureDetector gesture={touch}>
        <View className="mt-2" style={{ height: PLOT_HEIGHT + DAYS_HEIGHT }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
          {width > 0 ? (
            <Svg width={width} height={PLOT_HEIGHT + DAYS_HEIGHT}>
              <Defs>
                <LinearGradient id="spend-fill" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={LINE_START} stopOpacity={0.45} />
                  <Stop offset="1" stopColor={LINE_START} stopOpacity={0} />
                </LinearGradient>
                <LinearGradient id="spend-line" x1="0" y1="0" x2={plotWidth} y2="0" gradientUnits="userSpaceOnUse">
                  <Stop offset="0" stopColor={LINE_START} />
                  <Stop offset="1" stopColor={LINE_END} />
                </LinearGradient>
              </Defs>
              {ticks.map((tick) => (
                <Line key={tick} x1={0} x2={plotWidth} y1={y(tick)} y2={y(tick)} stroke={newTabs.rule} strokeWidth={1} />
              ))}
              {isMasked || highest <= 0
                ? null
                : ticks.map((tick) => (
                    <SvgText key={tick} x={width} y={y(tick) + 4} textAnchor="end" fontFamily={fontFamily.sansMed} fontSize={11} fill={colors.textSecondary}>
                      {`$${formatAxisAmount(tick)}`}
                    </SvgText>
                  ))}
              <Path d={line(previous)} fill="none" stroke={colors.borderStrong} strokeWidth={2} strokeDasharray="1 6" strokeLinecap="round" />
              {thisLine ? (
                <>
                  <Path d={`${thisLine} L ${x(throughDay)} ${PLOT_HEIGHT} L ${LEFT} ${PLOT_HEIGHT} Z`} fill="url(#spend-fill)" />
                  <Path d={thisLine} fill="none" stroke="url(#spend-line)" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
                </>
              ) : null}
              {touchedDay ? <Line x1={x(day)} x2={x(day)} y1={TOP} y2={PLOT_HEIGHT} stroke={colors.borderStrong} strokeWidth={1} /> : null}
              {throughDay > 0 ? (
                <Circle cx={x(day)} cy={y(spent)} r={5.5} fill={LINE_END} stroke={colors.surface} strokeWidth={3} />
              ) : null}
              {[1, 8, 15, 22, 29].filter((d) => d <= daysInMonth).map((d) => (
                <SvgText
                  key={d}
                  x={x(d)}
                  y={PLOT_HEIGHT + 17}
                  textAnchor={d === 1 ? 'start' : 'middle'}
                  fontFamily={fontFamily.sansMed}
                  fontSize={11}
                  fill={colors.textSecondary}
                >
                  {d}
                </SvgText>
              ))}
            </Svg>
          ) : null}
        </View>
      </GestureDetector>
    </Widget>
  )
}

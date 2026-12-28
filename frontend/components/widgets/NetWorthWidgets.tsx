import { Text, View, useWindowDimensions } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { TABULAR, Widget, WidgetRow } from '@/components/widgets/Widget'
import { colors, hexToRgba, newTabs, newTabsType, type NewTabsGradient } from '@/constants/theme'
import type { MonthlyChange } from '@/lib/accounts/monthlyChanges'
import { shortDollars, wholeDollars } from '@/lib/format/money'
import { figureWidth } from '@/lib/home/fitScale'

const BAR = 14

/** A rounded bar in parts, light to deep along each. */
function PartsBar({ parts, track }: { parts: { gradient: NewTabsGradient; share: number }[]; track?: string }) {
  return (
    <View className="flex-row gap-0.5 overflow-hidden" style={{ height: BAR, borderRadius: BAR / 2, backgroundColor: track }}>
      {parts
        .filter((part) => part.share > 0)
        .map(({ gradient, share }) => (
          <LinearGradient
            key={gradient}
            colors={newTabs.gradients[gradient]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            // Never thinner than it is tall, so a small part still shows.
            style={{ flexGrow: share, flexBasis: 0, minWidth: BAR, borderRadius: BAR / 2 }}
          />
        ))}
    </View>
  )
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <View className="flex-row items-center gap-1.5">
      <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: color }} />
      <Text className="font-sansMed text-sm text-textSecondary">{label}</Text>
    </View>
  )
}

/** The two halves of net worth: what's owned, split into invested and cash, and what's owed against it. */
export function OwnOweWidgets({ owned, invested, owed, isMasked }: { owned: number; invested: number; owed: number; isMasked: boolean }) {
  const cash = Math.max(0, owned - invested)
  const share = owned > 0 ? owed / owned : 0
  // Half the page, less the gap between the two and the card's own sides.
  const room = (useWindowDimensions().width - 20 * 2 - 12) / 2 - 16 * 2
  const figure = (amount: number) => {
    const whole = wholeDollars(amount, isMasked)
    return figureWidth(whole, newTabsType.figure.fontSize) > room ? shortDollars(amount, isMasked) : whole
  }
  const owedNote = owed <= 0 ? 'Nothing owed' : owned > 0 ? `${share < 0.01 ? 'Under 1' : Math.round(share * 100)}% of what you own` : 'Owed in all'
  return (
    <WidgetRow>
      <Widget grow icon="arrow-up-circle" title="You own" color={newTabs.gradients.green[1]} accessibilityLabel={`You own ${wholeDollars(owned, isMasked)}`}>
        <Text className="mb-4 mt-1" style={[newTabsType.figure, TABULAR, { color: colors.textPrimary }]} numberOfLines={1} adjustsFontSizeToFit>
          {figure(owned)}
        </Text>
        <PartsBar track={newTabs.rule} parts={[{ gradient: 'violet', share: Math.max(0, invested) }, { gradient: 'green', share: cash }]} />
        <View className="mt-2 flex-row flex-wrap gap-x-3">
          {invested > 0 ? <Legend color={newTabs.gradients.violet[1]} label="Invested" /> : null}
          <Legend color={newTabs.gradients.green[1]} label="Cash" />
        </View>
      </Widget>
      <Widget grow icon="arrow-down-circle" title="You owe" color={colors.expense} accessibilityLabel={`You owe ${wholeDollars(owed, isMasked)}. ${owedNote}`}>
        <Text className="mb-4 mt-1" style={[newTabsType.figure, TABULAR, { color: colors.textPrimary }]} numberOfLines={1} adjustsFontSizeToFit>
          {figure(owed)}
        </Text>
        <View className="overflow-hidden" style={{ height: BAR, borderRadius: BAR / 2, backgroundColor: hexToRgba(colors.expense, 0.12) }}>
          {owed > 0 ? (
            <LinearGradient
              colors={newTabs.gradients.rose}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={{ width: `${Math.min(100, (owned > 0 ? share : 1) * 100)}%`, minWidth: BAR, height: BAR, borderRadius: BAR / 2 }}
            />
          ) : null}
        </View>
        <Text className="mt-2 font-sansMed text-sm text-textSecondary" numberOfLines={2}>
          {owedNote}
        </Text>
      </Widget>
    </WidgetRow>
  )
}

const PLOT = 96
const MONTHS = 'JFMAMJJASOND'

/** How much net worth moved each month: up in green over the line, down in orange under it, this month's in words. */
export function MonthlyWidget({ months, isMasked }: { months: MonthlyChange[]; isMasked: boolean }) {
  // One month is the figure under the headline again.
  if (months.length < 2) return null
  const up = Math.max(0, ...months.map((m) => m.change))
  const down = Math.max(0, ...months.map((m) => -m.change))
  const range = up + down || 1
  const latest = months[months.length - 1]
  return (
    <Widget
      icon="bar-chart"
      title="Month by month"
      color={newTabs.gradients.blue[1]}
      accessibilityLabel={`Month by month. ${wholeDollars(Math.abs(latest.change), isMasked)} ${latest.change < 0 ? 'down' : 'up'} this month`}
    >
      <View className="mt-1 flex-row items-baseline gap-2">
        <Text style={[newTabsType.figure, TABULAR, { color: colors.textPrimary }]}>
          {isMasked ? '' : latest.change > 0 ? '+' : latest.change < 0 ? '−' : ''}
          {wholeDollars(Math.abs(latest.change), isMasked)}
        </Text>
        <Text className="font-sansMed text-sm text-textSecondary">this month</Text>
      </View>
      <View className="mt-3 flex-row">
        {months.map(({ month, change }, i) => (
          <View key={month} className="flex-1 items-center">
            <View style={{ height: (up / range) * PLOT, justifyContent: 'flex-end' }}>
              {change > 0 ? <MonthBar gradient="green" height={(change / range) * PLOT} /> : null}
            </View>
            <View className="my-0.5 w-full" style={{ height: 1, backgroundColor: newTabs.rule }} />
            <View style={{ height: (down / range) * PLOT }}>
              {change < 0 ? <MonthBar gradient="orange" height={(-change / range) * PLOT} /> : null}
            </View>
            <Text
              className={`mt-2 text-xs ${i === months.length - 1 ? 'font-sansSemi text-textPrimary' : 'font-sansMed text-textSecondary'}`}
            >
              {MONTHS[Number(month.slice(5, 7)) - 1]}
            </Text>
          </View>
        ))}
      </View>
    </Widget>
  )
}

function MonthBar({ gradient, height }: { gradient: NewTabsGradient; height: number }) {
  return <LinearGradient colors={newTabs.gradients[gradient]} style={{ width: 28, height: Math.max(5, height), borderRadius: 7 }} />
}

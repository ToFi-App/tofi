import { Text, View, useWindowDimensions } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { TABULAR, Widget, WidgetRow } from '@/components/widgets/Widget'
import { colors, hexToRgba, newTabs, newTabsType, type NewTabsGradient } from '@/constants/theme'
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

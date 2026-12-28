import { Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { colors, newTabs, newTabsType, shadow } from '@/constants/theme'

const HEIGHT = 76
const PLAY = 40
/** The middle of the year's figures, down from the top of its line. */
const NUMERAL_MIDDLE = newTabsType.numeral.fontSize * 0.61
/** Enough of a slant that the card's edges cutting the year off read as meant. */
const TILT = '-10deg'
/** More than the year takes, and centred on the card, so a narrow one crops it at both ends. */
const NUMERAL_WIDTH = 440

/**
 * The way into the year in review, at the top of Home's sheet: over the year itself, too big for the card and
 * tilted across it.
 */
export function YearWidget({ year }: { year: number }) {
  return (
    <View style={[shadow.lift, { height: HEIGHT, borderRadius: newTabs.widgetRadius, backgroundColor: newTabs.year.card }]}>
      <View className="absolute inset-0 overflow-hidden" style={{ borderRadius: newTabs.widgetRadius }}>
        <View style={{ position: 'absolute', left: '50%', top: HEIGHT / 2 - NUMERAL_MIDDLE, width: NUMERAL_WIDTH, marginLeft: -NUMERAL_WIDTH / 2, transform: [{ rotate: TILT }] }}>
          <Text allowFontScaling={false} numberOfLines={1} style={[newTabsType.numeral, { textAlign: 'center', color: newTabs.year.numeral }]}>
            {year}
          </Text>
        </View>
      </View>
      <View className="flex-1 flex-row items-center justify-between px-4">
        <Text style={[newTabsType.small, { color: colors.textInverse }]}>Your year in ToFi</Text>
        <View className="items-center justify-center" style={{ width: PLAY, height: PLAY, borderRadius: PLAY / 2, backgroundColor: colors.surface }}>
          {/* Nudged right: a play triangle looks off-centre when it's centred. */}
          <Ionicons name="play" size={18} color={newTabs.year.card} style={{ marginLeft: 2 }} />
        </View>
      </View>
    </View>
  )
}

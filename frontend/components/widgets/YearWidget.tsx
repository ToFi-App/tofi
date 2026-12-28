import { Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg'
import { colors, newTabs, newTabsType, shadow } from '@/constants/theme'

const HEIGHT = 104
const PLAY = 40

/** The way into the year in review, across the top of Home's sheet: an evening of its own, after the hills above it. */
export function YearWidget({ year }: { year: number }) {
  const { sky, sun, far, near } = newTabs.year
  return (
    <View style={[shadow.lift, { height: HEIGHT, borderRadius: newTabs.widgetRadius, backgroundColor: sky[0] }]}>
      <View className="absolute inset-0 overflow-hidden" style={{ borderRadius: newTabs.widgetRadius }}>
        <Svg width="100%" height="100%" viewBox="0 0 353 104" preserveAspectRatio="xMaxYMax slice">
          <Defs>
            <LinearGradient id="year-sky" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={sky[0]} />
              <Stop offset="0.6" stopColor={sky[1]} />
              <Stop offset="1" stopColor={sky[2]} />
            </LinearGradient>
          </Defs>
          <Rect x="-200" y="-100" width="753" height="304" fill="url(#year-sky)" />
          <Circle cx="222" cy="42" r="13" fill={sun} />
          <Path d="M-200 104 L60 100 Q104 92 132 74 T180 60 Q206 62 224 74 T268 64 Q296 42 316 46 T360 60 L560 70 V204 H-200Z" fill={far} />
          <Path d="M-200 110 L100 104 Q150 98 180 84 T232 88 Q262 76 288 72 T360 84 L560 90 V204 H-200Z" fill={near} />
        </Svg>
      </View>
      <View className="flex-1 flex-row items-center justify-between px-4">
        <View>
          <Text className="font-sansSemi text-base text-textInverse">Your year in ToFi</Text>
          <Text style={[newTabsType.title, { color: colors.textInverse }]}>{year}</Text>
        </View>
        <View
          className="items-center justify-center"
          style={{ width: PLAY, height: PLAY, borderRadius: PLAY / 2, backgroundColor: colors.frostCardBorder }}
        >
          {/* Nudged right: a play triangle looks off-centre when it's centred. */}
          <Ionicons name="play" size={18} color={sky[0]} style={{ marginLeft: 2 }} />
        </View>
      </View>
    </View>
  )
}

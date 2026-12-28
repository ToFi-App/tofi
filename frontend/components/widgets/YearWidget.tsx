import { Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg'
import { colors, newTabs, newTabsType, shadow } from '@/constants/theme'

/** The way into the year in review: a small evening of its own, after the hills at the top of Home. */
export function YearWidget({ year }: { year: number }) {
  const { sky, sun, far, near } = newTabs.year
  return (
    <View style={[shadow.lift, { flex: 1, minHeight: 168, borderRadius: newTabs.widgetRadius, backgroundColor: sky[0] }]}>
      <View className="absolute inset-0 overflow-hidden" style={{ borderRadius: newTabs.widgetRadius }}>
        <Svg width="100%" height="100%" viewBox="0 0 170 170" preserveAspectRatio="xMidYMax slice">
          <Defs>
            <LinearGradient id="year-sky" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={sky[0]} />
              <Stop offset="0.6" stopColor={sky[1]} />
              <Stop offset="1" stopColor={sky[2]} />
            </LinearGradient>
          </Defs>
          <Rect x="-200" y="-200" width="600" height="400" fill="url(#year-sky)" />
          <Circle cx="124" cy="102" r="13" fill={sun} />
          <Path d="M-200 132 L-20 140 Q10 104 30 108 T62 128 Q80 98 94 100 T126 130 Q142 116 154 118 T200 134 L400 132 V190 H-200Z" fill={far} />
          <Path d="M-200 150 L-20 152 Q20 128 38 130 T72 148 Q92 122 106 124 T142 150 Q158 138 172 138 T400 150 V190 H-200Z" fill={near} />
        </Svg>
      </View>
      <View className="p-4">
        <View className="flex-row items-center gap-1.5">
          <Ionicons name="play-circle" size={18} color={colors.textInverse} />
          <Text className="font-sansSemi text-base text-textInverse">Your year</Text>
        </View>
        <Text className="mt-1" style={[newTabsType.figure, { color: colors.textInverse }]}>
          {year}
        </Text>
      </View>
    </View>
  )
}

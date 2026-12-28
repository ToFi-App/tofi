import { View } from 'react-native'
import { colors } from '@/constants/theme'

/** Connections used out of those a trial includes, one segment each. White segments for unused ones on the plan card's sky. */
export function UsageBar({ used, limit, onSky = false }: { used: number; limit: number; onSky?: boolean }) {
  const track = onSky ? colors.surface : colors.border
  return (
    <View className="flex-row gap-1" accessible={false}>
      {Array.from({ length: limit }, (_, i) => (
        <View key={i} className="h-1.5 flex-1 rounded-full" style={{ backgroundColor: i < used ? colors.primary : track }} />
      ))}
    </View>
  )
}

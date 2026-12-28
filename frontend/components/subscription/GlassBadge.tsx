import { View } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { PlanBadge, type PlanBadgeKind } from '@/components/subscription/PlanBadge'
import { GlassPane } from '@/components/ui/GlassPane'
import { borderRadius, glassPane } from '@/constants/theme'

const PANE = 76
/** Room at each side for the tilted panes to fan out. */
const FAN = 28

/** The paywall's emblem: the plan's badge on a pane of glass, with two tinted panes fanned out behind it. */
export function GlassBadge({ kind }: { kind: PlanBadgeKind }) {
  const behind = [
    { id: 'left', tint: glassPane.fan.left, left: 0, rotate: '-14deg' },
    { id: 'right', tint: glassPane.fan.right, left: FAN * 2, rotate: '14deg' },
  ]
  return (
    <View accessible={false} style={{ width: PANE + FAN * 2, height: PANE + 8 }}>
      {behind.map(({ id, tint, left, rotate }) => (
        <LinearGradient
          key={id}
          colors={tint}
          style={{
            position: 'absolute',
            top: 8,
            left,
            width: PANE,
            height: PANE - 8,
            borderRadius: borderRadius.lg,
            borderWidth: 1,
            borderColor: glassPane.rim,
            transform: [{ rotate }],
          }}
        />
      ))}
      <GlassPane radius={borderRadius.lg} style={{ position: 'absolute', left: FAN, width: PANE, height: PANE }}>
        <View className="flex-1 items-center justify-center">
          <PlanBadge kind={kind} size={68} isBare />
        </View>
      </GlassPane>
    </View>
  )
}

import { View } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { colors, hexToRgba } from '@/constants/theme'

/** How pale the fill starts at the left, as a share of its colour; it deepens to full at its end. */
const FILL_START_OPACITY = 0.3
/** How far a tick reaches above and below the bar. */
const TICK_OVERHANG = 4

/**
 * What's been spent of a budget, as a bar: one fill, pale at the left and deepening to full strength
 * at its end, so the eye lands where spending has got to. A tick marks where an even pace would put
 * spending by today; once over, a dark tick marks the limit and the bar runs on past it.
 */
export function PaceBar({
  spent,
  budget,
  elapsed,
  color,
  height = 12,
}: {
  spent: number
  budget: number
  /** How much of the month has passed, 0 to 1. The even-pace tick only shows while it's running. */
  elapsed: number
  color: string
  height?: number
}) {
  // The bar spans the larger of budget and spending, so going over runs past the limit's tick.
  const scale = Math.max(budget, spent)
  const share = (amount: number) => (scale > 0 ? Math.max(0, Math.min(amount, scale)) / scale : 0)
  const filled = share(spent)
  const isRunning = elapsed > 0 && elapsed < 1
  return (
    <View style={{ height: height + TICK_OVERHANG * 2, justifyContent: 'center' }}>
      <View style={{ height, borderRadius: height / 2, backgroundColor: colors.surfaceRaised, overflow: 'hidden' }}>
        {filled > 0 ? (
          // At least as wide as it is tall, so a first small purchase still shows as a rounded nub.
          <LinearGradient
            colors={[hexToRgba(color, FILL_START_OPACITY), color]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={{ width: `${filled * 100}%`, minWidth: height, height, borderRadius: height / 2 }}
          />
        ) : null}
      </View>
      {isRunning ? <Tick at={share(budget * elapsed)} color={colors.textSecondary} /> : null}
      {spent > budget ? <Tick at={share(budget)} color={colors.textPrimary} /> : null}
    </View>
  )
}

/** A thin mark across the bar at a share of its length. */
function Tick({ at, color }: { at: number; color: string }) {
  return (
    <View
      style={{
        position: 'absolute',
        left: `${at * 100}%`,
        marginLeft: -1,
        top: 0,
        bottom: 0,
        width: 2,
        borderRadius: 1,
        backgroundColor: color,
      }}
    />
  )
}

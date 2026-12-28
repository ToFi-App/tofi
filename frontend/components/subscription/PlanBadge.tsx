import { View } from 'react-native'
import Svg, { Path, Polygon, Rect } from 'react-native-svg'
import { colors, planBadge } from '@/constants/theme'

export type PlanBadgeKind = 'trial' | 'paid'

/** The art's share of the badge. */
const ART_SHARE = 0.64

/** The mark of a plan on its card and the paywall: a wrapped gift for the free trial, a cut gem for a paid plan. */
export function PlanBadge({ kind, size = 44, isBare = false }: { kind: PlanBadgeKind; size?: number; /** Without its white disc, for a surface of its own. */ isBare?: boolean }) {
  return (
    <View className="items-center justify-center rounded-full" style={{ width: size, height: size, backgroundColor: isBare ? undefined : colors.surface }}>
      <Svg width={size * ART_SHARE} height={size * ART_SHARE} viewBox="0 0 24 24">
        {kind === 'trial' ? <Gift /> : <Gem />}
      </Svg>
    </View>
  )
}

function Gift() {
  const { box, lid, ribbon, ribbonShade } = planBadge.gift
  return (
    <>
      <Rect x={4} y={10.5} width={16} height={11} rx={2} fill={box} />
      <Rect x={10.4} y={10.5} width={3.2} height={11} fill={ribbonShade} />
      <Rect x={2.6} y={7.4} width={18.8} height={4.6} rx={1.4} fill={lid} />
      <Rect x={10.4} y={7.4} width={3.2} height={4.6} fill={ribbon} />
      {/* The bow: two loops meeting at the lid, each with its hole showing. */}
      <Path
        d="M12 7.2C10.9 4.2 9.3 2.6 7.7 2.7C6.2 2.8 5.6 4.3 6.3 5.5C7 6.7 9.2 7.2 12 7.2ZM12 7.2C13.1 4.2 14.7 2.6 16.3 2.7C17.8 2.8 18.4 4.3 17.7 5.5C17 6.7 14.8 7.2 12 7.2Z"
        fill="none"
        stroke={ribbon}
        strokeWidth={1.7}
        strokeLinejoin="round"
      />
    </>
  )
}

/** The gem's facets, lit from the top left. */
const FACETS: Array<{ points: string; tone: keyof typeof planBadge.gem }> = [
  { points: '6,3.5 8,9.5 2,9.5', tone: 'light' },
  { points: '6,3.5 12,3.5 8,9.5', tone: 'bright' },
  { points: '12,3.5 16,9.5 8,9.5', tone: 'light' },
  { points: '12,3.5 18,3.5 16,9.5', tone: 'sky' },
  { points: '18,3.5 22,9.5 16,9.5', tone: 'mid' },
  { points: '2,9.5 8,9.5 12,21.5', tone: 'sky' },
  { points: '8,9.5 16,9.5 12,21.5', tone: 'mid' },
  { points: '16,9.5 22,9.5 12,21.5', tone: 'deep' },
]

function Gem() {
  return (
    <>
      {FACETS.map(({ points, tone }) => (
        // Stroked in its own colour, or hairline gaps show between neighbours.
        <Polygon key={points} points={points} fill={planBadge.gem[tone]} stroke={planBadge.gem[tone]} strokeWidth={0.4} strokeLinejoin="round" />
      ))}
    </>
  )
}

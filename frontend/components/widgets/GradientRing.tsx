import type { ReactNode } from 'react'
import { View } from 'react-native'
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg'
import { colors, hexToRgba, newTabs, type NewTabsGradient } from '@/constants/theme'
import { arcPath, pointOnCircle } from '@/lib/charts/arc'

/** A thick ring filled clockwise from the top, light to deep, with a white dot at its end and room inside for a figure. */
export function GradientRing({
  id,
  fraction,
  gradient,
  size,
  stroke,
  children,
}: {
  /** Unique on the screen: SVG looks gradients up by it. */
  id: string
  fraction: number
  gradient: NewTabsGradient
  size: number
  stroke: number
  children?: ReactNode
}) {
  const [light, deep] = newTabs.gradients[gradient]
  // Its colour is part of the id: SVG keeps the first gradient it met under a name.
  const fill = `${id}-${gradient}`
  const centre = size / 2
  const radius = (size - stroke) / 2
  const end = -90 + 360 * Math.min(1, fraction)
  const tip = pointOnCircle(centre, centre, radius, end)
  return (
    <View className="items-center justify-center" style={{ width: size, height: size }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Defs>
          <LinearGradient id={fill} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={light} />
            <Stop offset="1" stopColor={deep} />
          </LinearGradient>
        </Defs>
        <Circle cx={centre} cy={centre} r={radius} fill="none" stroke={hexToRgba(light, 0.25)} strokeWidth={stroke} />
        {fraction > 0.005 ? (
          <>
            <Path d={arcPath(centre, centre, radius, -90, end)} fill="none" stroke={`url(#${fill})`} strokeWidth={stroke} strokeLinecap="round" />
            {fraction < 1 ? <Circle cx={tip.x} cy={tip.y} r={stroke / 4} fill={colors.surface} /> : null}
          </>
        ) : null}
      </Svg>
      {children}
    </View>
  )
}

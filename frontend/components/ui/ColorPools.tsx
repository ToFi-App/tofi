import { StyleSheet } from 'react-native'
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg'

export interface ColorPool {
  /** Unique on the screen: SVG looks gradients up by it. */
  id: string
  color: string
  cx: number
  cy: number
  r: number
}

interface ColorPoolsProps {
  pools: ColorPool[]
  /** How strong each pool is at its middle, 0 to 1. */
  strength: number
  width: number
  height: number
}

/**
 * Soft pools of color fading out from their middles, laid over a backdrop so it reads as a mesh of
 * light. Takes a measured size: react-native-svg on the new architecture doesn't redraw percentage
 * sizes when the parent resizes, so it is keyed on the size it was given.
 */
export function ColorPools({ pools, strength, width, height }: ColorPoolsProps) {
  if (width <= 0 || height <= 0) return null
  return (
    <Svg key={`${width}x${height}`} width={width} height={height} style={StyleSheet.absoluteFill}>
      <Defs>
        {pools.map((pool) => (
          <RadialGradient key={pool.id} id={pool.id} cx={pool.cx} cy={pool.cy} r={pool.r} gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={pool.color} stopOpacity={strength} />
            <Stop offset="0.55" stopColor={pool.color} stopOpacity={strength * 0.35} />
            <Stop offset="1" stopColor={pool.color} stopOpacity={0} />
          </RadialGradient>
        ))}
      </Defs>
      {pools.map((pool) => (
        <Rect key={pool.id} x="0" y="0" width={width} height={height} fill={`url(#${pool.id})`} />
      ))}
    </Svg>
  )
}

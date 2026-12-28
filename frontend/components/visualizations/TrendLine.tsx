import { memo } from 'react'
import { Defs, G, LinearGradient, Path, Stop } from 'react-native-svg'

/** A trend line and the fading area under it. `gradientId` must be unique among mounted charts. */
export const LineLayer = memo(function LineLayer({
  gradientId,
  areaPath,
  linePath,
  lineColor,
}: {
  gradientId: string
  areaPath: string
  linePath: string
  lineColor: string
}) {
  return (
    <G>
      <Defs>
        <LinearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={lineColor} stopOpacity={0.22} />
          <Stop offset="1" stopColor={lineColor} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      {areaPath ? <Path d={areaPath} fill={`url(#${gradientId})`} /> : null}
      {linePath ? (
        <Path d={linePath} stroke={lineColor} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
      ) : null}
    </G>
  )
})
